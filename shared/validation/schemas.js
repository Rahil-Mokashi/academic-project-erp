import { z } from 'zod';

// This file is the single source of truth for request validation rules.
// It is imported directly (ESM) by the Vite client, and required (via Node's
// require(esm) support, stable since Node 22.12+) by the CommonJS server —
// see server/src/validators/schemas.js. Keep it framework-agnostic: no
// Express/React imports here.

// Sign-in accepts an email or a PRN, so a PRN that looks like somebody's email
// could lock that person out.
const prnField = z.string().max(50).refine((v) => !v.includes('@'), 'A PRN cannot contain @');

// ─── Auth Schemas ───
export const signupSchema = z.object({
    username: z.string().min(2, 'Username must be at least 2 characters').max(100),
    email: z.string().email('Invalid email address'),
    password: z.string()
        .min(8, 'Password must be at least 8 characters')
        .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
        .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
        .regex(/[0-9]/, 'Password must contain at least one number'),
    // 'admin' is deliberately absent: admins are created with
    // server/scripts/create-admin.js, never through the public sign-up form.
    role: z.enum(['student', 'teacher', 'expert']).optional().default('student'),
    branch: z.string().max(50).optional(),
    prn: prnField.optional(),
    mobile: z.string().max(20).optional(),
    year: z.string().max(10).optional(),
});

// The identifier field accepts either an email address or a PRN (see
// auth.controller.js login(), which matches against both columns), so it
// cannot be constrained to email format here.
export const loginSchema = z.object({
    email: z.string().min(1, 'Email or PRN is required'),
    password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
    email: z.string().email('Invalid email address'),
});

export const resetPasswordSchema = z.object({
    password: z.string()
        .min(8, 'Password must be at least 8 characters')
        .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
        .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
        .regex(/[0-9]/, 'Password must contain at least one number'),
});

export const updatePasswordSchema = z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string()
        .min(8, 'Password must be at least 8 characters')
        .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
        .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
        .regex(/[0-9]/, 'Password must contain at least one number'),
});

export const refreshTokenSchema = z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
});

// ─── User Schemas ───
export const updateProfileSchema = z.object({
    username: z.string().min(2).max(100).optional(),
    bio: z.string().max(500).optional(),
    mobile: z.string().max(20).optional(),
    skills: z.array(z.string().trim().min(1).max(60)).max(30, 'List at most 30 skills').optional(),
    year: z.string().max(10).optional(),
    prn: prnField.optional(),
});

// ─── Project Schemas ───
const databaseId = z.coerce.number().int().positive().max(2147483647);

// Multipart forms can only send text, so lists arrive as JSON strings.
const fromJson = (value) => {
    if (typeof value !== 'string') return value;
    try { return JSON.parse(value); } catch { return value; }
};

export const createProjectSchema = z.object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(255),
    description: z.string().trim().min(10, 'Description must be at least 10 characters'),
    domainTags: z.preprocess(fromJson, z.array(z.string().trim().min(1).max(60)).max(20)).optional().default([]),
    visibility: z.enum(['public', 'private', 'department']).optional().default('private'),
    // Each becomes an invitation the student can accept or decline.
    groupMembers: z.preprocess(fromJson, z.array(databaseId).max(2, 'A group has at most 3 members')).optional().default([]),
    categoryId: z.coerce.number().int().positive().optional(),
    semester: z.coerce.number().int().min(1).max(12).optional(),
    sponsoredBy: z.string().max(255).optional().nullable(),
});

export const updateProjectSchema = z.object({
    title: z.string().min(3).max(255).optional(),
    description: z.string().min(10).optional(),
    domainTags: z.array(z.string()).optional(),
    visibility: z.enum(['public', 'private', 'department']).optional(),
    sponsoredBy: z.string().max(255).optional().nullable(),
});

export const updateProjectStatusSchema = z.object({
    status: z.enum(['pending', 'under_review', 'approved', 'needs_revision']),
});

export const updatePhaseSchema = z.object({
    phase: z.string().min(1),
    completed: z.boolean().optional(),
    description: z.string().optional(),
});

export const updatePhasesSchema = z.object({
    phases: z.array(z.object({
        phaseNumber: z.number().int().min(1).max(100),
        completed: z.boolean().optional(),
        description: z.string().optional(),
    })),
});

export const inviteMemberSchema = z.object({
    userId: databaseId.optional(),
    email: z.string().trim().email('Invalid email address').optional(),
}).refine((v) => v.userId || v.email, 'Provide userId or email.');

export const requestMentorSchema = z.object({ mentorId: databaseId });

export const deadlinesSchema = z.object({
    deadlines: z.array(z.object({
        phaseNumber: z.number().int().min(1).max(100),
        deadline: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Enter a valid deadline date'),
    })).min(1, 'Provide at least one deadline').max(100),
});

export const phaseNameSchema = z.object({
    phaseName: z.string().trim().min(1, 'Phase name is required.').max(100),
});

export const createCategorySchema = z.object({
    name: z.string().trim().min(1, 'Category name is required.').max(100, 'Category name must be 100 characters or less.'),
    branch: z.string().trim().max(50).nullish(),
});

export const approvalSchema = z.object({ action: z.enum(['approve', 'reject']) });

// ─── Feedback Schemas ───
export const createFeedbackSchema = z.object({
    projectId: z.number().int().positive(),
    // Left out by the review forms: the server works it out from the rubric.
    rating: z.number().int().min(1).max(5).optional(),
    comment: z.string().max(5000).optional(),
    rubricScores: z.record(z.string().max(60), z.number().min(0, 'Rubric scores run from 0 to 10').max(10, 'Rubric scores run from 0 to 10'))
        .refine((scores) => Object.keys(scores).length <= 20, 'Too many rubric fields')
        .optional().default({}),
}).refine((v) => v.rating || Object.keys(v.rubricScores).length > 0, 'Score at least one criterion or give a rating.');

export const announcementSchema = z.object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(255),
    content: z.string().trim().min(3, 'Write a message').max(2000),
    branch: z.string().trim().min(1, 'Choose a branch').max(50),
});

// ─── Query Schemas ───
export const paginationSchema = z.object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export const projectFilterSchema = z.object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
    status: z.enum(['pending', 'under_review', 'approved', 'needs_revision']).optional(),
    branch: z.string().optional(),
    domain: z.string().optional(),
    visibility: z.enum(['public', 'private', 'department']).optional(),
    search: z.string().optional(),
    categoryId: z.coerce.number().int().positive().optional(),
});

export const idParamSchema = z.object({
    id: z.coerce.number().int().positive(),
});

export const tokenParamSchema = z.object({
    token: z.string().min(1),
});
