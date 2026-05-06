import { prisma } from "@/lib/prisma";
import { LeadStatus, LeadSource, Priority } from "@prisma/client";

// ═══════════════════════════════════
// TYPES
// ═══════════════════════════════════
export interface CreateLeadData {
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  source?: LeadSource;
  status?: LeadStatus;
  priority?: Priority;
  value?: number;
  notes?: string;
  assignedToId?: string;
}

export interface UpdateLeadData {
  name?: string;
  email?: string;
  phone?: string;
  company?: string;
  source?: LeadSource;
  status?: LeadStatus;
  priority?: Priority;
  value?: number;
  notes?: string;
  assignedToId?: string;
  aiScore?: number;
  aiSummary?: string;
}

export interface LeadFilters {
  status?: LeadStatus;
  priority?: Priority;
  source?: LeadSource;
  assignedToId?: string;
  search?: string;
  page?: number;
  limit?: number;
}

// ═══════════════════════════════════
// LEAD CREATE
// ═══════════════════════════════════
export async function createLead(data: CreateLeadData, userId: string) {
  const lead = await prisma.lead.create({
    data: {
      ...data,
      assignedToId: data.assignedToId || userId,
    },
    include: {
      assignedTo: {
        select: { id: true, name: true, email: true },
      },
    },
  });
  return lead;
}

// ═══════════════════════════════════
// ALL LEADS GET KARO
// ═══════════════════════════════════
export async function getLeads(filters: LeadFilters, userId: string, role: string) {
  const {
    status,
    priority,
    source,
    assignedToId,
    search,
    page = 1,
    limit = 10,
  } = filters;

  const skip = (page - 1) * limit;

  // Admin/Manager → sab leads dekh sakte hain
  // Sales Rep → sirf apne leads
  const baseWhere =
    role === "SALES_REP" ? { assignedToId: userId } : {};

  const where: any = {
    ...baseWhere,
    ...(status && { status }),
    ...(priority && { priority }),
    ...(source && { source }),
    ...(assignedToId && { assignedToId }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { company: { contains: search, mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
      ],
    }),
  };

  const [leads, total] = await Promise.all([
    prisma.lead.findMany({
      where,
      include: {
        assignedTo: {
          select: { id: true, name: true, email: true },
        },
        _count: {
          select: { activities: true, emails: true },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.lead.count({ where }),
  ]);

  return {
    leads,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

// ═══════════════════════════════════
// SINGLE LEAD GET KARO
// ═══════════════════════════════════
export async function getLeadById(leadId: string, userId: string, role: string) {
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      assignedTo: {
        select: { id: true, name: true, email: true },
      },
      activities: {
        orderBy: { createdAt: "desc" },
        include: {
          user: {
            select: { id: true, name: true },
          },
        },
      },
      emails: {
        orderBy: { sentAt: "desc" },
      },
    },
  });

  if (!lead) return null;

  // Sales rep sirf apna lead dekh sakta hai
  if (role === "SALES_REP" && lead.assignedToId !== userId) {
    return null;
  }

  return lead;
}

// ═══════════════════════════════════
// LEAD UPDATE KARO
// ═══════════════════════════════════
export async function updateLead(
  leadId: string,
  data: UpdateLeadData,
  userId: string,
  role: string
) {
  // Permission check
  const existing = await prisma.lead.findUnique({
    where: { id: leadId },
  });

  if (!existing) return null;

  if (role === "SALES_REP" && existing.assignedToId !== userId) {
    return null;
  }

  const lead = await prisma.lead.update({
    where: { id: leadId },
    data,
    include: {
      assignedTo: {
        select: { id: true, name: true, email: true },
      },
    },
  });

  return lead;
}

// ═══════════════════════════════════
// LEAD DELETE KARO
// ═══════════════════════════════════
export async function deleteLead(leadId: string, userId: string, role: string) {
  const existing = await prisma.lead.findUnique({
    where: { id: leadId },
  });

  if (!existing) return false;

  // Sirf Admin ya Manager delete kar sakte hain
  if (role === "SALES_REP") return false;

  await prisma.lead.delete({ where: { id: leadId } });
  return true;
}

// ═══════════════════════════════════
// DASHBOARD STATS
// ═══════════════════════════════════
export async function getLeadStats(userId: string, role: string) {
  const baseWhere = role === "SALES_REP" ? { assignedToId: userId } : {};

  const [total, newLeads, contacted, qualified, won, lost] = await Promise.all([
    prisma.lead.count({ where: baseWhere }),
    prisma.lead.count({ where: { ...baseWhere, status: "NEW" } }),
    prisma.lead.count({ where: { ...baseWhere, status: "CONTACTED" } }),
    prisma.lead.count({ where: { ...baseWhere, status: "QUALIFIED" } }),
    prisma.lead.count({ where: { ...baseWhere, status: "WON" } }),
    prisma.lead.count({ where: { ...baseWhere, status: "LOST" } }),
  ]);

  const totalValue = await prisma.lead.aggregate({
    where: { ...baseWhere, status: "WON" },
    _sum: { value: true },
  });

  return {
    total,
    newLeads,
    contacted,
    qualified,
    won,
    lost,
    totalWonValue: totalValue._sum.value || 0,
    conversionRate: total > 0 ? ((won / total) * 100).toFixed(1) : "0",
  };
}