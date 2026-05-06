// src/lib/email/reader.ts
// Email Reader — SalesAI
// Gmail se unread emails fetch karta hai IMAP ke through

import imapSimple, { ImapSimple, Message } from "imap-simple";
import { simpleParser, ParsedMail } from "mailparser";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ParsedEmail {
  uid: number;
  subject: string;
  from: string;
  fromName: string;
  body: string;
  receivedAt: Date;
  raw: ParsedMail;
}

// ─── IMAP Config ─────────────────────────────────────────────────────────────

function buildConfig() {
  const host     = process.env.IMAP_HOST;
  const port     = Number(process.env.IMAP_PORT ?? 993);
  const user     = process.env.IMAP_USER;
  const password = process.env.IMAP_PASSWORD;

  if (!host || !user || !password) {
    throw new Error(
      "Missing IMAP config. Set IMAP_HOST, IMAP_USER, IMAP_PASSWORD in .env"
    );
  }

  return {
    imap: {
      host,
      port,
      user,
      password,
      tls: true,
      tlsOptions: {
        rejectUnauthorized: false, // ✅ FIXED — SSL error fix
      },
      authTimeout: 10000,
      connTimeout: 15000,
    },
  };
}

// ─── Main Fetch Function ──────────────────────────────────────────────────────

export async function fetchUnreadEmails(
  limit = 20,
  markAsRead = false
): Promise<ParsedEmail[]> {
  let connection: ImapSimple | null = null;

  try {
    // 1. Gmail IMAP server se connect karo
    connection = await imapSimple.connect(buildConfig());

    // 2. INBOX open karo
    await connection.openBox("INBOX");

    // 3. Sirf UNSEEN (unread) emails search karo
    const searchCriteria = ["UNSEEN"];

    // 4. Jo fields chahiye wo fetch karo
    const fetchOptions = {
      bodies: ["HEADER", "TEXT", ""],
      markSeen: markAsRead,
      struct: false,
    };

    const messages: Message[] = await connection.search(
      searchCriteria,
      fetchOptions
    );

    // 5. Koi email nahi — empty return
    if (messages.length === 0) {
      console.log("[EmailReader] No unread emails found");
      return [];
    }

    // 6. Latest pehle, limit lagao
    const latest = messages.slice(-limit).reverse();

    // 7. Sab emails parallel mein parse karo
    const parsed = await Promise.all(
      latest.map((msg) => parseMessage(msg))
    );

    // 8. Failed emails filter karo
    return parsed.filter(Boolean) as ParsedEmail[];

  } catch (err) {
    console.error("[EmailReader] Connection failed:", err);
    throw err;
  } finally {
    // Connection hamesha band karo
    if (connection) {
      try {
        connection.end();
      } catch (_) {
        // ignore
      }
    }
  }
}

// ─── Message Parser ───────────────────────────────────────────────────────────

async function parseMessage(msg: Message): Promise<ParsedEmail | null> {
  try {
    // Raw email body nikalo
    const allPart = msg.parts.find((p) => p.which === "");

    if (!allPart?.body) {
      console.warn(
        `[EmailReader] No body found for UID ${msg.attributes.uid}`
      );
      return null;
    }

    // mailparser se parse karo
    const parsed: ParsedMail = await simpleParser(allPart.body as string);

    // Plain text body nikalo
    const body =
      parsed.text?.trim() ||
      (parsed.html ? stripHtml(parsed.html) : "") ||
      "(no body)";

    // Sender info nikalo
    const fromAddress = parsed.from?.value?.[0];
    const from        = fromAddress?.address ?? "";
    const fromName    = fromAddress?.name ?? from;

    return {
      uid:        msg.attributes.uid as number,
      subject:    parsed.subject ?? "(no subject)",
      from,
      fromName,
      body,
      receivedAt: parsed.date ?? new Date(),
      raw:        parsed,
    };

  } catch (err) {
    console.error("[EmailReader] Failed to parse message:", err);
    return null;
  }
}

// ─── HTML Stripper ────────────────────────────────────────────────────────────

function stripHtml(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s{2,}/g, " ")
    .trim();
}

// ─── Mark As Read ─────────────────────────────────────────────────────────────

export async function markEmailsAsRead(uids: number[]): Promise<void> {
  if (uids.length === 0) return;

  let connection: ImapSimple | null = null;

  try {
    connection = await imapSimple.connect(buildConfig());
    await connection.openBox("INBOX");
    await connection.addFlags(uids, "\\Seen");
    console.log(`[EmailReader] Marked ${uids.length} email(s) as read`);

  } catch (err) {
    console.error("[EmailReader] markEmailsAsRead failed:", err);
    throw err;
  } finally {
    if (connection) {
      try {
        connection.end();
      } catch (_) {
        // ignore
      }
    }
  }
}

// ─── Fetch And Process ────────────────────────────────────────────────────────

export async function fetchAndProcess(limit = 20): Promise<ParsedEmail[]> {
  // markAsRead: true — process hone ke baad read mark karo
  const emails = await fetchUnreadEmails(limit, true);

  if (emails.length > 0) {
    console.log(`[EmailReader] Fetched ${emails.length} unread email(s)`);
  } else {
    console.log("[EmailReader] No new emails to process");
  }

  return emails;
}