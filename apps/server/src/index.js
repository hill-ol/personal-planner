import { ApolloServer } from '@apollo/server';
import { startStandaloneServer } from '@apollo/server/standalone';
import { loadFilesSync } from '@graphql-tools/load-files';
import { mergeTypeDefs } from '@graphql-tools/merge';
import pkg from '@prisma/client';
import { PrismaLibSql } from '@prisma/adapter-libsql';
import { GraphQLError, GraphQLScalarType, Kind } from 'graphql';
import { timingSafeEqual } from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import 'dotenv/config';

const { PrismaClient } = pkg;

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DEFAULT_PORT = 4001;
const API_KEY = process.env.API_KEY;
if (!API_KEY) {
    throw new Error('API_KEY is not set. Refusing to start with authentication disabled.');
}

const adapter = new PrismaLibSql({
    url: process.env.DATABASE_URL,
    authToken: process.env.TURSO_AUTH_TOKEN,
});
const prisma = new PrismaClient({ adapter });

const typeDefsArray = loadFilesSync(path.join(__dirname, '../schema'), {
    extensions: ['graphql'],
});

const typeDefs = mergeTypeDefs(typeDefsArray);

function badInput(message) {
    return new GraphQLError(message, {
        extensions: { code: 'BAD_USER_INPUT', http: { status: 400 } },
    });
}

function parseIsoDate(value, typeName) {
    if (typeof value !== 'string') {
        throw badInput(`${typeName} must be an ISO-8601 string.`);
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        throw badInput(`${typeName} cannot represent an invalid date: ${value}`);
    }
    return date;
}

function isoScalar(name, description) {
    return new GraphQLScalarType({
        name,
        description,
        serialize(value) {
            const date = value instanceof Date ? value : new Date(value);
            if (Number.isNaN(date.getTime())) {
                throw new GraphQLError(`${name} cannot serialize an invalid date: ${value}`);
            }
            return date.toISOString();
        },
        parseValue(value) {
            return parseIsoDate(value, name);
        },
        parseLiteral(ast) {
            if (ast.kind !== Kind.STRING) {
                throw badInput(`${name} must be an ISO-8601 string.`);
            }
            return parseIsoDate(ast.value, name);
        },
    });
}

function notFound(what, id) {
    return new GraphQLError(`${what} not found: ${id}`, {
        extensions: { code: 'NOT_FOUND', http: { status: 404 } },
    });
}

function missingDetails(type, field) {
    return badInput(`\`${field}\` is required when type is ${type}.`);
}

async function findOrThrow(model, label, id, options = {}) {
    const record = await prisma[model].findUnique({ where: { id }, ...options });
    if (!record) throw notFound(label, id);
    return record;
}

async function deleteWithRecurrence(model, id) {
    const record = await prisma[model].findUnique({ where: { id } });
    if (!record) return false;

    await prisma.$transaction(async (tx) => {
        await tx[model].delete({ where: { id } });
        // recurrenceId is SET NULL on delete, so the recurrence row would otherwise linger.
        if (record.recurrenceId) {
            await tx.recurrence.delete({ where: { id: record.recurrenceId } });
        }
    });

    return true;
}

function recurrenceCreate(recurrenceInput) {
    return {
        create: {
            ...recurrenceInput,
            daysOfWeek: recurrenceInput.daysOfWeek ? JSON.stringify(recurrenceInput.daysOfWeek) : null,
        },
    };
}

const ITEM_INCLUDE = {
    assignment: true,
    deadline: true,
    socialEvent: { include: { invitees: true } },
    recurrence: true,
};
const HABIT_INCLUDE = { recurrence: true, completions: true };
const COURSE_INCLUDE = { recurrence: true };
const DAY_ENTRY_INCLUDE = { songInfo: true };
const RECAP_INCLUDE = { songInfo: true, highlights: true };

const ITEM_TYPENAMES = {
    ASSIGNMENT: 'Assignment',
    DEADLINE: 'Deadline',
    SOCIAL_EVENT: 'SocialEvent',
    TASK: 'Task',
};

function itemDetailsData(type, input, op) {
    if (type === 'ASSIGNMENT') {
        if (!input.assignmentDetails) throw missingDetails(type, 'assignmentDetails');
        return { assignment: { [op]: input.assignmentDetails } };
    }
    if (type === 'DEADLINE') {
        if (!input.deadlineDetails) throw missingDetails(type, 'deadlineDetails');
        return { deadline: { [op]: input.deadlineDetails } };
    }
    if (type === 'SOCIAL_EVENT') {
        const details = input.socialEventDetails;
        if (!details) throw missingDetails(type, 'socialEventDetails');
        const invitees = (details.inviteeIds ?? []).map((id) => ({ id }));
        return {
            socialEvent: {
                [op]: {
                    endDate: details.endDate,
                    location: details.location,
                    invitees: op === 'create' ? { connect: invitees } : { set: invitees },
                },
            },
        };
    }
    return {};
}

function flattenItem(item) {
    return { ...item, ...item.assignment, ...item.deadline, ...item.socialEvent };
}

function flattenSubtype(row) {
    return { ...row.item, ...row };
}

async function findSubtypes(model, extraInclude = {}) {
    const rows = await prisma[model].findMany({
        include: { item: { include: { recurrence: true } }, ...extraInclude },
    });
    return rows.map(flattenSubtype);
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DAYS_PER_WEEK = 7;
const DAYS_PER_MONTH = 30;

// Habit completions and day entries are keyed by UTC day.
function toDayKey(value) {
    const date = value instanceof Date ? value : new Date(value);
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function findDayEntry(date) {
    const start = toDayKey(date);
    const end = new Date(start.getTime() + MS_PER_DAY);
    return prisma.dayEntry.findFirst({
        where: { date: { gte: start, lt: end } },
        orderBy: { date: 'asc' },
        include: DAY_ENTRY_INCLUDE,
    });
}

function completionQualifies(completion, targetQuantity) {
    if (targetQuantity == null) return true;
    return completion.quantity != null && completion.quantity >= targetQuantity;
}

function periodLengthInDays(recurrence) {
    const interval = recurrence?.interval ?? 1;
    switch (recurrence?.frequency) {
        case 'WEEKLY':
            return DAYS_PER_WEEK * interval;
        case 'MONTHLY':
            return DAYS_PER_MONTH * interval;
        default:
            return interval;
    }
}

function computeStreaks(habit) {
    const period = periodLengthInDays(habit.recurrence);
    const days = [
        ...new Set(
            habit.completions
                .filter((completion) => completionQualifies(completion, habit.targetQuantity))
                .map((completion) => toDayKey(completion.completedAt).getTime())
        ),
    ].sort((a, b) => b - a);

    if (days.length === 0) return { currentStreak: 0, longestStreak: 0 };

    let longestStreak = 1;
    let currentStreak = 1;
    let run = 1;
    let stillCurrent = true;

    for (let i = 1; i < days.length; i += 1) {
        const gapInDays = (days[i - 1] - days[i]) / MS_PER_DAY;
        if (gapInDays <= period) {
            run += 1;
            if (stillCurrent) currentStreak = run;
        } else {
            run = 1;
            stillCurrent = false;
        }
        longestStreak = Math.max(longestStreak, run);
    }

    return { currentStreak, longestStreak };
}

// The stored streak can lapse through inactivity between writes, so it is re-checked on read.
function effectiveCurrentStreak(habit, now = new Date()) {
    if (!Array.isArray(habit.completions)) return habit.currentStreak;

    const qualifying = habit.completions.filter((completion) =>
        completionQualifies(completion, habit.targetQuantity)
    );
    if (qualifying.length === 0) return 0;

    const newestDay = Math.max(
        ...qualifying.map((completion) => toDayKey(completion.completedAt).getTime())
    );
    const daysSince = (toDayKey(now).getTime() - newestDay) / MS_PER_DAY;

    if (daysSince > periodLengthInDays(habit.recurrence)) return 0;

    return computeStreaks(habit).currentStreak;
}

async function syncHabitStreaks(habitId) {
    const habit = await findOrThrow('habit', 'Habit', habitId, { include: HABIT_INCLUDE });

    const { currentStreak, longestStreak } = computeStreaks(habit);

    return prisma.habit.update({
        where: { id: habitId },
        data: { currentStreak, longestStreak },
        include: HABIT_INCLUDE,
    });
}

const resolvers = {
    DateTime: isoScalar('DateTime', 'An ISO-8601 date-time string.'),
    Time: isoScalar('Time', 'An ISO-8601 date-time string carrying a time of day.'),
    Query: {
        habits: () => prisma.habit.findMany({ include: HABIT_INCLUDE }),
        courses: () => prisma.course.findMany({ include: COURSE_INCLUDE }),
        persons: () => prisma.person.findMany(),
        dayEntries: () => prisma.dayEntry.findMany({ include: DAY_ENTRY_INCLUDE }),
        dayEntry: (_parent, args) => findDayEntry(args.date),
        weeklyRecaps: () => prisma.weeklyRecap.findMany({ include: RECAP_INCLUDE }),
        achievements: () => prisma.achievement.findMany(),
        assignments: () => findSubtypes('assignment'),
        deadlines: () => findSubtypes('deadline'),
        socialEvents: () => findSubtypes('socialEvent', { invitees: true }),
        items: async () => {
            const items = await prisma.item.findMany({ include: ITEM_INCLUDE });
            return items.map(flattenItem);
        },
        itemsForDateRange: async (_parent, args) => {
            const items = await prisma.item.findMany({
                where: {
                    OR: [
                        { startDate: { gte: args.startDate, lte: args.endDate } },
                        // Multi-day events that started before the window but overlap it.
                        {
                            startDate: { lt: args.startDate },
                            socialEvent: { endDate: { gte: args.startDate } },
                        },
                    ],
                },
                include: ITEM_INCLUDE,
            });

            return items.map(flattenItem);
        },
    },
    Mutation: {
        createPerson: (_parent, args) => {
            return prisma.person.create({
                data: { name: args.input.name },
            });
        },
        createHabit: (_parent, args) => {
            return prisma.habit.create({
                data: {
                    name: args.input.name,
                    currentStreak: 0,
                    longestStreak: 0,
                    recurrence: recurrenceCreate(args.input.recurrence),
                },
                include: HABIT_INCLUDE,
            });
        },
        createItem: async (_parent, args) => {
            const { type, assignmentDetails, deadlineDetails, socialEventDetails, recurrence, ...itemFields } = args.input;

            const result = await prisma.item.create({
                data: {
                    ...itemFields,
                    type,
                    ...(recurrence && { recurrence: recurrenceCreate(recurrence) }),
                    ...itemDetailsData(type, args.input, 'create'),
                },
                include: ITEM_INCLUDE,
            });

            return flattenItem(result);
        },
        createCourse: (_parent, args) => {
            return prisma.course.create({
                data: {
                    name: args.input.name,
                    instructor: args.input.instructor,
                    location: args.input.location,
                    icon: args.input.icon,
                    recurrence: recurrenceCreate(args.input.recurrence),
                },
                include: COURSE_INCLUDE,
            });
        },
        setDayFocus: async (_parent, args) => {
            const existing = await findDayEntry(args.date);
            if (existing) {
                return prisma.dayEntry.update({
                    where: { id: existing.id },
                    data: { focus: args.focus },
                    include: DAY_ENTRY_INCLUDE,
                });
            }
            return prisma.dayEntry.create({
                data: { date: toDayKey(args.date), focus: args.focus },
                include: DAY_ENTRY_INCLUDE,
            });
        },
        createDayEntry: (_parent, args) => {
            return prisma.dayEntry.create({
                data: {
                    date: args.input.date,
                    mood: args.input.mood,
                    photo: args.input.photo,
                    ...(args.input.songInfo && {
                        songInfo: { create: args.input.songInfo },
                    }),
                },
                include: DAY_ENTRY_INCLUDE,
            });
        },
        createWeeklyRecap: (_parent, args) => {
            return prisma.weeklyRecap.create({
                data: {
                    weekStartDate: args.input.weekStartDate,
                    moodTrend: args.input.moodTrend,
                    completionRate: args.input.completionRate,
                    tasksCompletedCount: args.input.tasksCompletedCount,
                    highlightPhoto: args.input.highlightPhoto,
                    ...(args.input.songInfo && {
                        songInfo: { create: args.input.songInfo },
                    }),
                    ...(args.input.highlights && {
                        highlights: { create: args.input.highlights },
                    }),
                },
                include: RECAP_INCLUDE,
            });
        },
        completeHabit: async (_parent, args) => {
            const habit = await findOrThrow('habit', 'Habit', args.habitId);
            const completedAt = toDayKey(new Date());

            // Completing a quantity-tracked habit counts as hitting its target.
            await prisma.habitCompletion.upsert({
                where: {
                    habitId_completedAt: { habitId: args.habitId, completedAt },
                },
                update: { quantity: habit.targetQuantity },
                create: { habitId: args.habitId, completedAt, quantity: habit.targetQuantity },
            });

            return syncHabitStreaks(args.habitId);
        },
        updateItem: async (_parent, args) => {
            const existing = await findOrThrow('item', 'Item', args.id);
            const { assignmentDetails, deadlineDetails, socialEventDetails, recurrence, ...itemFields } = args.input;
            const data = { ...itemFields, ...itemDetailsData(existing.type, args.input, 'update') };

            if (recurrence) {
                data.recurrence = recurrenceCreate(recurrence);
            } else if (existing.recurrenceId) {
                data.recurrence = { disconnect: true };
            }

            const result = await prisma.$transaction(async (tx) => {
                const updated = await tx.item.update({ where: { id: args.id }, data, include: ITEM_INCLUDE });
                if (existing.recurrenceId) {
                    await tx.recurrence.delete({ where: { id: existing.recurrenceId } });
                }
                return updated;
            });

            return flattenItem(result);
        },
        updateItemStatus: async (_parent, args) => {
            await findOrThrow('item', 'Item', args.id);
            const result = await prisma.item.update({
                where: { id: args.id },
                data: { status: args.status },
                include: ITEM_INCLUDE,
            });

            return flattenItem(result);
        },
        deleteItem: (_parent, args) => deleteWithRecurrence('item', args.id),
        deleteCourse: (_parent, args) => deleteWithRecurrence('course', args.id),
        logHabitProgress: async (_parent, args) => {
            await findOrThrow('habit', 'Habit', args.habitId);
            const completedAt = toDayKey(args.date);

            await prisma.habitCompletion.upsert({
                where: {
                    habitId_completedAt: { habitId: args.habitId, completedAt },
                },
                update: { quantity: args.quantity },
                create: { habitId: args.habitId, completedAt, quantity: args.quantity },
            });

            return syncHabitStreaks(args.habitId);
        },
    },
    Item: {
        __resolveType: (item) => ITEM_TYPENAMES[item.type] ?? null,
    },
    Habit: {
        currentStreak: (habit) => effectiveCurrentStreak(habit),
    },
    Recurrence: {
        // Stored as a JSON string because SQLite has no array type.
        daysOfWeek: (recurrence) =>
            recurrence.daysOfWeek ? JSON.parse(recurrence.daysOfWeek) : null,
    },
    DayEntry: {
        songOfTheDay: (dayEntry) => dayEntry.songInfo ?? null,
    },
    WeeklyRecap: {
        topSong: (weeklyRecap) => weeklyRecap.songInfo ?? null,
    },
};

const server = new ApolloServer({
    typeDefs,
    resolvers,
    introspection: process.env.NODE_ENV !== 'production',
});

function keysMatch(provided, expected) {
    const providedBuffer = Buffer.from(provided, 'utf8');
    const expectedBuffer = Buffer.from(expected, 'utf8');
    if (providedBuffer.length !== expectedBuffer.length) return false;
    return timingSafeEqual(providedBuffer, expectedBuffer);
}

const { url } = await startStandaloneServer(server, {
    listen: { port: Number(process.env.PORT ?? DEFAULT_PORT) },
    context: async ({ req }) => {
        const authHeader = req.headers.authorization ?? '';
        const [scheme, ...rest] = authHeader.split(' ');
        const providedKey = scheme.toLowerCase() === 'bearer' ? rest.join(' ') : null;

        if (providedKey === null || !keysMatch(providedKey, API_KEY)) {
            throw new GraphQLError('Unauthorized: invalid or missing API key', {
                extensions: { code: 'UNAUTHENTICATED', http: { status: 401 } },
            });
        }

        return {};
    },
});

console.log(`Server running at ${url}`);
