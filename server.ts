import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { matchFaceBiometrics, CandidateProfile } from './server/geminiFace';

dotenv.config();

const app = express();
const PORT = 3000;

// High payload limit for handling multi-shot face photos and base64 datasets
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// 1. Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    aiEngine: process.env.GEMINI_API_KEY ? 'Gemini 3.7 Flash Active' : 'Fallback Simulator',
  });
});

// 2. Face Recognition Biometric Endpoint
app.post('/api/recognize-face', async (req, res) => {
  try {
    const { liveImageBase64, candidates, requestedEmployeeId } = req.body as {
      liveImageBase64: string;
      candidates: CandidateProfile[];
      requestedEmployeeId?: string;
    };

    if (!liveImageBase64) {
      res.status(400).json({ error: 'Missing liveImageBase64' });
      return;
    }

    if (!candidates || !Array.isArray(candidates) || candidates.length === 0) {
      res.status(400).json({ error: 'No candidate profiles provided' });
      return;
    }

    // If a specific employee is targeted (e.g. employee selecting their name or automatic 1:N scan),
    // prioritize their profile at the top of candidate array
    let sortedCandidates = [...candidates];
    if (requestedEmployeeId) {
      sortedCandidates = sortedCandidates.sort((a, b) => (a.id === requestedEmployeeId ? -1 : b.id === requestedEmployeeId ? 1 : 0));
    }

    const result = await matchFaceBiometrics(liveImageBase64, sortedCandidates);
    res.json(result);
  } catch (error) {
    console.error('Error processing face recognition:', error);
    res.status(500).json({
      error: 'Face recognition failed',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// 3. Google Sheets Sync Proxy
app.post('/api/google-sheets/sync', async (req, res) => {
  try {
    const { scriptUrl, appsScriptUrl, sheetId, sheetName, data } = req.body;
    const targetUrl = ((scriptUrl || appsScriptUrl) as string || '').trim();

    if (!targetUrl || !targetUrl.startsWith('http')) {
      res.status(400).json({
        success: false,
        message: 'ยังไม่ได้ระบุ Google Apps Script Webhook URL กรุณาไปที่เมนู "ตั้งค่า" เพื่อใส่ Webhook URL',
      });
      return;
    }

    try {
      // Forward payload to Google Apps Script Web App with automatic redirect following
      const scriptResponse = await fetch(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        redirect: 'follow',
        body: JSON.stringify({
          action: 'APPEND_ATTENDANCE',
          sheetId: sheetId || '',
          sheetName: sheetName || 'Attendance_Logs',
          record: data,
          data: data,
        }),
      });

      const responseText = await scriptResponse.text();

      // Check if Google returned an Auth Login page (happens when Deploy was set to 'Only Myself' instead of 'Anyone')
      if (
        responseText.includes('accounts.google.com') ||
        responseText.includes('ServiceLogin') ||
        responseText.includes('Sign in - Google Accounts')
      ) {
        res.status(401).json({
          success: false,
          message: 'Google Sheets ปฏิเสธการเข้าถึง: กรุณาแก้ไขการ Deploy ใน Apps Script โดยเลือก "ผู้มีสิทธิ์เข้าถึง (Who has access)" เป็น "ทุกคน (Anyone)"',
          rawResponse: responseText.slice(0, 300),
        });
        return;
      }

      let parsedJson: { status?: string; message?: string; row?: number; error?: string } = {};
      try {
        parsedJson = JSON.parse(responseText);
      } catch {
        // If not JSON but 200 OK
      }

      if (scriptResponse.ok && (parsedJson.status === 'success' || !parsedJson.status)) {
        res.json({
          success: true,
          message: parsedJson.message || 'ซิงค์ข้อมูลลง Google Sheets เรียบร้อยแล้ว',
          details: parsedJson,
          sheetRow: parsedJson.row,
        });
        return;
      } else {
        res.status(scriptResponse.ok ? 400 : scriptResponse.status).json({
          success: false,
          message: parsedJson.message || parsedJson.error || `Google Apps Script ตอบกลับข้อผิดพลาด (${scriptResponse.status})`,
          rawResponse: responseText.slice(0, 300),
        });
        return;
      }
    } catch (scriptErr) {
      console.warn('Apps Script forward error:', scriptErr);
      res.status(502).json({
        success: false,
        message: `ไม่สามารถเชื่อมต่อไปยัง Webhook URL ได้: ${scriptErr instanceof Error ? scriptErr.message : 'Network Error'} กรุณาตรวจสอบ URL ในเมนูตั้งค่า`,
      });
      return;
    }
  } catch (error) {
    console.error('Google Sheets Sync Proxy Error:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์ในการซิงค์ข้อมูล',
    });
  }
});

// 4. Google Apps Script Code Generator Endpoint
app.get('/api/google-sheets/generate-script', (req, res) => {
  const code = `/**
 * Google Apps Script for Face Recognition Attendance System
 * คัดลอกโค้ดนี้ไปวางใน Google Sheet -> ส่วนขยาย (Extensions) -> Apps Script
 * แล้วกดบันทึก และกด 'ทำให้ใช้งานได้' (Deploy) -> 'การทำให้ใช้งานได้ใหม่' (New deployment) -> ชนิด 'เว็บแอป' (Web app)
 * กำหนด 'ผู้มีสิทธิ์เข้าถึง' (Who has access) = 'ทุกคน' (Anyone)
 */

function doPost(e) {
  try {
    var rawData = e.postData.contents;
    var json = JSON.parse(rawData);
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    
    // Create Header if Sheet is empty
    if (sheet.getLastRow() === 0) {
      sheet.appendRow([
        "รหัสบันทึก (Record ID)",
        "รหัสพนักงาน (Emp ID)",
        "ชื่อ-นามสกุล (Full Name)",
        "ตำแหน่ง (Position)",
        "ระดับ (Level)",
        "แผนก (Department)",
        "อายุ (Age)",
        "ประเภทการลงเวลา (Type)",
        "วันที่ (Date)",
        "เวลา (Time)",
        "สถานะ (Status)",
        "ความแม่นยำ AI (%)",
        "ละติจูด (Latitude)",
        "ลองจิจูด (Longitude)",
        "สถานที่ / พิกัด (Location)",
        "สถานะพื้นที่ (Office Zone)",
        "ระยะห่าง (Meters)",
        "Google Maps URL",
        "เหตุผลการระบุตัวตน (AI Reason)",
        "อุปกรณ์ (Device)",
        "วันเวลาสากล (Timestamp)"
      ]);
      sheet.getRange("A1:U1").setFontWeight("bold").setBackground("#0f172a").setFontColor("#38bdf8");
    }
    
    var r = json.record || json.data || {};
    
    sheet.appendRow([
      r.recordId || Utilities.getUuid(),
      r.employeeId || "",
      r.fullName || "",
      r.position || "",
      r.level || "",
      r.department || "",
      r.age || "",
      r.type || "",
      r.date || "",
      r.time || "",
      r.status || "",
      r.confidence || "",
      r.latitude || "",
      r.longitude || "",
      r.locationAddress || "",
      r.inOfficeZone || "",
      r.distanceFromOffice || "",
      r.googleMapsLink || "",
      r.matchReason || "",
      r.device || "",
      r.timestamp || new Date().toISOString()
    ]);
    
    return ContentService.createTextOutput(JSON.stringify({
      status: "success",
      message: "บันทึกข้อมูลลงเวลาเข้า Google Sheet สำเร็จ",
      row: sheet.getLastRow()
    })).setMimeType(ContentService.MimeType.JSON);
    
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      status: "error",
      message: err.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  return ContentService.createTextOutput(JSON.stringify({
    status: "ok",
    service: "Face Attendance Google Sheet Sync Engine",
    time: new Date().toISOString()
  })).setMimeType(ContentService.MimeType.JSON);
}
`;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(code);
});

// 5. Mount Vite middleware for dev or static dist for production
async function setupVite() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Face Recognition Attendance Server running on http://0.0.0.0:${PORT}`);
  });
}

setupVite();
