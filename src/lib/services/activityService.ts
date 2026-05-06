import { prisma } from "@/lib/prisma";
import { ActivityType } from "@prisma/client";

// ═══════════════════════════════════
// TYPES
// ═══════════════════════════════════
export interface CreateActivityData {
  type: ActivityType;
  title: string;
  description?: string;
  dueDate?: string;
  leadId: string;
}

// ═══════════════════════════════════
// ACTIVITY CREATE
// ═══════════════════════════════════
export async function createActivity(
  data: CreateActivityData,
  userId: string
) {
  const activity = await prisma.activity.create({
    data: {
      type: data.type,
      title: data.title,
      description: data.description,
      dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
      leadId: data.leadId,
      userId,
    },
    include: {
      user: { select: { id: true, name: true } },
      lead: { select: { id: true, name: true } },
    },
  });
  return activity;
}

// ═══════════════════════════════════
// ACTIVITIES GET KARO (Lead ke liye)
// ═══════════════════════════════════
export async function getActivitiesByLead(leadId: string) {
  const activities = await prisma.activity.findMany({
    where: { leadId },
    include: {
      user: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return activities;
}

// ═══════════════════════════════════
// ALL ACTIVITIES (User ke liye)
// ═══════════════════════════════════
export async function getActivitiesByUser(
  userId: string,
  role: string,
  page = 1,
  limit = 10
) {
  const skip = (page - 1) * limit;
  const where = role === "SALES_REP" ? { userId } : {};

  const [activities, total] = await Promise.all([
    prisma.activity.findMany({
      where,
      include: {
        user: { select: { id: true, name: true } },
        lead: { select: { id: true, name: true, company: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.activity.count({ where }),
  ]);

  return {
    activities,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

// ═══════════════════════════════════
// ACTIVITY COMPLETE MARK KARO
// ═══════════════════════════════════
export async function completeActivity(
  activityId: string,
  userId: string,
  role: string
) {
  const existing = await prisma.activity.findUnique({
    where: { id: activityId },
  });

  if (!existing) return null;

  if (role === "SALES_REP" && existing.userId !== userId) {
    return null;
  }

  const activity = await prisma.activity.update({
    where: { id: activityId },
    data: { completed: true },
    include: {
      user: { select: { id: true, name: true } },
      lead: { select: { id: true, name: true } },
    },
  });

  return activity;
}

// ═══════════════════════════════════
// UPCOMING ACTIVITIES
// ═══════════════════════════════════
export async function getUpcomingActivities(userId: string, role: string) {
  const where =
    role === "SALES_REP"
      ? {
          userId,
          completed: false,
          dueDate: { gte: new Date() },
        }
      : {
          completed: false,
          dueDate: { gte: new Date() },
        };

  const activities = await prisma.activity.findMany({
    where,
    include: {
      user: { select: { id: true, name: true } },
      lead: { select: { id: true, name: true, company: true } },
    },
    orderBy: { dueDate: "asc" },
    take: 10,
  });

  return activities;
}

// ═══════════════════════════════════
// ACTIVITY DELETE
// ═══════════════════════════════════
export async function deleteActivity(
  activityId: string,
  userId: string,
  role: string
) {
  const existing = await prisma.activity.findUnique({
    where: { id: activityId },
  });

  if (!existing) return false;

  if (role === "SALES_REP" && existing.userId !== userId) {
    return false;
  }

  await prisma.activity.delete({ where: { id: activityId } });
  return true;
}