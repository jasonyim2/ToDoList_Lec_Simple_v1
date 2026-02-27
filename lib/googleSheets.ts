const GOOGLE_SHEET_MACRO_URL = "https://script.google.com/macros/s/AKfycbw56xoC4_A075mxyU5l5sxxzg0IZHAwPmRdz-Pe78nbozM2iIIxtd3Itwe2DJthAUAfLQ/exec";

export async function saveToGoogleSheet(sheetName: string, dataObj: any) {
    try {
        const payload = JSON.stringify({
            sheetName: sheetName,
            data: dataObj
        });

        const response = await fetch(GOOGLE_SHEET_MACRO_URL, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: payload,
        });

        const result = await response.json();
        return result.status === "success";
    } catch (error) {
        console.error("Google Sheets Error:", error);
        return false;
    }
}
