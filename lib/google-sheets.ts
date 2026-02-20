import { JWT } from 'google-auth-library';
import { GoogleSpreadsheet } from 'google-spreadsheet';
import fs from 'fs';
import path from 'path';

export interface DailyTaskBase {
    task_id: string;
    date: string;
    cutoff_date?: string;
    title: string;
    priority?: string;
    status: string;
    due_time?: string;
    category?: string;
    created_at?: string;
    updated_at?: string;
}

export interface MementoLogBase {
    memento_id: string;
    date: string;
    content: string;
    emotion_tag?: string;
    created_at?: string;
}

export interface LongTermGoalBase {
    goal_id: string;
    date: string;
    title: string;
    status: string;
    is_changed: boolean | string;
    last_updated?: string;
    created_at?: string;
}

export class GoogleSheetsService {
    private doc: GoogleSpreadsheet;
    private isInitialized = false;

    constructor(private spreadsheetId: string) {
        let clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
        let privateKey = process.env.GOOGLE_PRIVATE_KEY;

        // Fallback to local file if environment variables are missing
        if (!clientEmail || !privateKey) {
            const saPath = path.join(process.cwd(), 'service-account.json');
            if (fs.existsSync(saPath)) {
                const saConfig = JSON.parse(fs.readFileSync(saPath, 'utf8'));
                clientEmail = saConfig.client_email;
                privateKey = saConfig.private_key;
            } else {
                throw new Error(`Missing Google Sheets credentials. Please set GOOGLE_CLIENT_EMAIL and GOOGLE_PRIVATE_KEY environment variables or provide service-account.json`);
            }
        }

        // Vercel sometimes escapes newlines in environment variables, so we replace them
        const formattedPrivateKey = privateKey?.replace(/\\n/g, '\n');

        const auth = new JWT({
            email: clientEmail,
            key: formattedPrivateKey,
            scopes: ['https://www.googleapis.com/auth/spreadsheets'],
        });

        this.doc = new GoogleSpreadsheet(this.spreadsheetId, auth);
    }

    async init() {
        if (!this.isInitialized) {
            await this.doc.loadInfo();
            this.isInitialized = true;
        }
    }

    async appendTasks(tasks: DailyTaskBase[]) {
        await this.init();
        const sheet = this.doc.sheetsByTitle['daily_tasks'];
        if (!sheet) throw new Error('Sheet "daily_tasks" not found');

        const formattedRows = tasks.map(t => ({
            task_id: t.task_id,
            date: t.date,
            cutoff_date: t.cutoff_date || '',
            title: t.title,
            priority: t.priority || '',
            status: t.status,
            due_time: t.due_time || '',
            category: t.category || '',
            created_at: t.created_at || new Date().toISOString(),
            updated_at: t.updated_at || new Date().toISOString(),
        }));
        await sheet.addRows(formattedRows);
    }

    async appendMementos(mementos: MementoLogBase[]) {
        await this.init();
        const sheet = this.doc.sheetsByTitle['memento_logs'];
        if (!sheet) throw new Error('Sheet "memento_logs" not found');

        const formattedRows = mementos.map(m => ({
            memento_id: m.memento_id,
            date: m.date,
            content: m.content,
            emotion_tag: m.emotion_tag || '',
            created_at: m.created_at || new Date().toISOString(),
        }));
        await sheet.addRows(formattedRows);
    }

    async appendGoals(goals: LongTermGoalBase[]) {
        await this.init();
        const sheet = this.doc.sheetsByTitle['long_term_goals'];
        if (!sheet) throw new Error('Sheet "long_term_goals" not found');

        const formattedRows = goals.map(g => ({
            goal_id: g.goal_id,
            date: g.date,
            title: g.title,
            status: g.status,
            is_changed: String(g.is_changed),
            last_updated: g.last_updated || new Date().toISOString(),
            created_at: g.created_at || new Date().toISOString(),
        }));
        await sheet.addRows(formattedRows);
    }

    async upsertMementos(mementos: MementoLogBase[]) {
        await this.init();
        const sheet = this.doc.sheetsByTitle['memento_logs'];
        if (!sheet) throw new Error('Sheet "memento_logs" not found');

        const rows = await sheet.getRows();
        const newIds = new Set(mementos.map(m => m.memento_id));

        // Delete rows that are not in the new list
        for (const row of rows) {
            if (!newIds.has(row.get('memento_id'))) {
                await row.delete();
            }
        }

        // Update or append
        for (const m of mementos) {
            const existingRow = rows.find(r => r.get('memento_id') === m.memento_id);
            if (existingRow) {
                existingRow.assign({
                    date: m.date,
                    content: m.content,
                    emotion_tag: m.emotion_tag || '',
                });
                await existingRow.save();
            } else {
                await sheet.addRow({
                    memento_id: m.memento_id,
                    date: m.date,
                    content: m.content,
                    emotion_tag: m.emotion_tag || '',
                    created_at: m.created_at || new Date().toISOString(),
                });
            }
        }
    }

    async upsertGoals(goals: LongTermGoalBase[]) {
        await this.init();
        const sheet = this.doc.sheetsByTitle['long_term_goals'];
        if (!sheet) throw new Error('Sheet "long_term_goals" not found');

        const rows = await sheet.getRows();
        const newIds = new Set(goals.map(g => g.goal_id));

        // Delete rows that are not in the new list
        for (const row of rows) {
            if (!newIds.has(row.get('goal_id'))) {
                await row.delete();
            }
        }

        // Update or append
        for (const g of goals) {
            const existingRow = rows.find(r => r.get('goal_id') === g.goal_id);
            if (existingRow) {
                existingRow.assign({
                    date: g.date,
                    title: g.title,
                    status: g.status,
                    is_changed: String(g.is_changed),
                    last_updated: new Date().toISOString(),
                });
                await existingRow.save();
            } else {
                await sheet.addRow({
                    goal_id: g.goal_id,
                    date: g.date,
                    title: g.title,
                    status: g.status,
                    is_changed: String(g.is_changed),
                    last_updated: new Date().toISOString(),
                    created_at: g.created_at || new Date().toISOString(),
                });
            }
        }
    }
}
