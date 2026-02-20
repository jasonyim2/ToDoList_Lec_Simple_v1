import { NextRequest, NextResponse } from 'next/server';
import { GoogleSheetsService } from '@/lib/google-sheets';

const SPREADSHEET_ID = '1Zun3D6xytOqBL_JvD-ExfTgo-B7rvWOAd5j5FeDMt2s';

export async function POST(req: NextRequest) {
    try {
        const payload = await req.json();
        const { tasks, mementos, goals, isImmediateSync } = payload;

        const sheetsService = new GoogleSheetsService(SPREADSHEET_ID);

        const promises = [];

        if (tasks && tasks.length > 0) {
            promises.push(sheetsService.appendTasks(tasks));
        }
        if (mementos && mementos.length > 0) {
            if (isImmediateSync) {
                promises.push(sheetsService.upsertMementos(mementos));
            } else {
                promises.push(sheetsService.appendMementos(mementos));
            }
        }
        if (goals && goals.length > 0) {
            if (isImmediateSync) {
                promises.push(sheetsService.upsertGoals(goals));
            } else {
                promises.push(sheetsService.appendGoals(goals));
            }
        }

        if (promises.length > 0) {
            await Promise.all(promises);
        }

        return NextResponse.json({ success: true, message: 'Sync completed successfully' });
    } catch (error: any) {
        console.error('Google Sheets Sync Error:', error.message);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
