import React, { useState, useEffect } from 'react';
import {
  Camera,
  LayoutDashboard,
  Users,
  Settings,
  Clock,
  MapPin,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Building2,
} from 'lucide-react';
import { GoogleSheetConfig, GeoLocationData } from '../types';

interface NavbarProps {
  activeTab: 'scan' | 'dashboard' | 'employees' | 'settings';
  setActiveTab: (tab: 'scan' | 'dashboard' | 'employees' | 'settings') => void;
  sheetConfig: GoogleSheetConfig;
  currentGeo: GeoLocationData | null;
  totalEmployeesCount: number;
  todayAttendanceCount: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  sheetConfig,
  currentGeo,
  totalEmployeesCount,
  todayAttendanceCount,
}) => {
  const [currentTime, setCurrentTime] = useState<Date>(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Format Thai Buddhist Era Date
  const thaiMonths = [
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
  ];
  const thaiDays = ['วันอาทิตย์', 'วันจันทร์', 'วันอังคาร', 'วันพุธ', 'วันพฤหัสบดี', 'วันศุกร์', 'วันเสาร์'];

  const dayName = thaiDays[currentTime.getDay()];
  const dateNum = currentTime.getDate();
  const monthName = thaiMonths[currentTime.getMonth()];
  const yearBE = currentTime.getFullYear() + 543;
  const timeString = currentTime.toLocaleTimeString('th-TH', { hour12: false });

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 text-slate-900 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-18 gap-4">
          
          {/* Logo & Brand Identity */}
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => setActiveTab('scan')}>
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center flex-shrink-0 shadow-md shadow-indigo-200">
              <Camera className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-lg sm:text-xl tracking-tight text-slate-900">
                  FACE<span className="text-indigo-600">CONNECT</span>
                </span>
                <span className="inline-flex px-2.5 py-0.5 text-xs font-bold tracking-wide rounded-md bg-purple-50 text-purple-700 border border-purple-200">
                  PEA บึงกาฬ
                </span>
              </div>
              <p className="text-xs text-slate-500 flex items-center gap-1.5 font-medium">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <span>การไฟฟ้าส่วนภูมิภาค จังหวัดบึงกาฬ • ลงเวลาสแกนใบหน้า & Google Sheets</span>
              </p>
            </div>
          </div>

          {/* Center: Live Clock & GPS Status Badge (Desktop/Tablet) */}
          <div className="hidden md:flex items-center gap-4 bg-slate-50 px-4 py-2 rounded-xl border border-slate-200">
            <div className="flex items-center gap-2 text-slate-700 text-sm">
              <Clock className="w-4 h-4 text-indigo-600" />
              <span className="text-xs text-slate-500">{dayName} {dateNum} {monthName} {yearBE}</span>
              <span className="font-mono font-bold text-slate-900 text-base">{timeString}</span>
            </div>

            <div className="h-4 w-px bg-slate-200" />

            {/* GPS Geolocation Indicator */}
            <div className="flex items-center gap-1.5 text-xs">
              <MapPin className={`w-3.5 h-3.5 ${currentGeo?.inOfficeZone ? 'text-emerald-600' : 'text-amber-600'}`} />
              <span className={currentGeo?.inOfficeZone ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                {currentGeo ? (currentGeo.inOfficeZone ? 'ในพื้นที่หน่วยงาน' : 'GPS ตรวจจับได้') : 'กำลังระบุพิกัด...'}
              </span>
            </div>

            <div className="h-4 w-px bg-slate-200" />

            {/* Google Sheets Sync Indicator */}
            {(() => {
              const isConfigured = Boolean((sheetConfig.scriptUrl || sheetConfig.appsScriptUrl)?.trim());
              return (
                <div
                  onClick={() => !isConfigured && setActiveTab('settings')}
                  className={`flex items-center gap-1.5 text-xs px-2 py-1 rounded-lg transition ${
                    isConfigured
                      ? 'text-emerald-700 font-semibold'
                      : 'text-amber-700 font-semibold bg-amber-50 cursor-pointer hover:bg-amber-100'
                  }`}
                  title={isConfigured ? 'Google Sheets เชื่อมต่อพร้อมซิงค์' : 'คลิกเพื่อไปตั้งค่า Webhook Google Sheets'}
                >
                  <FileSpreadsheet className={`w-3.5 h-3.5 ${isConfigured ? 'text-emerald-600' : 'text-amber-600'}`} />
                  <span className="hidden lg:inline">Sheets:</span>
                  <span className="inline-flex items-center gap-1">
                    <span className={`w-1.5 h-1.5 rounded-full ${isConfigured ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                    <span>{isConfigured ? 'พร้อมซิงค์' : 'รอใส่ Webhook'}</span>
                  </span>
                </div>
              );
            })()}
          </div>

          {/* Action Tabs for Desktop */}
          <nav className="flex items-center gap-1 sm:gap-2">
            <button
              id="nav-scan-tab"
              onClick={() => setActiveTab('scan')}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                activeTab === 'scan'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span className="hidden sm:inline">สแกนลงเวลา</span>
            </button>

            <button
              id="nav-dashboard-tab"
              onClick={() => setActiveTab('dashboard')}
              className={`relative flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                activeTab === 'dashboard'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              <span className="hidden sm:inline">แดชบอร์ด</span>
              {todayAttendanceCount > 0 && (
                <span className="ml-1 px-1.5 py-0.2 text-[10px] font-bold rounded-full bg-emerald-500 text-white">
                  {todayAttendanceCount}
                </span>
              )}
            </button>

            <button
              id="nav-employees-tab"
              onClick={() => setActiveTab('employees')}
              className={`relative flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                activeTab === 'employees'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Users className="w-4 h-4" />
              <span className="hidden sm:inline">พนักงาน & Dataset</span>
              <span className="hidden lg:inline-flex px-1.5 py-0.2 text-[10px] font-bold rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                {totalEmployeesCount}
              </span>
            </button>

            <button
              id="nav-settings-tab"
              onClick={() => setActiveTab('settings')}
              className={`flex items-center gap-2 p-2.5 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'settings'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
              }`}
              title="ตั้งค่าพิกัด & Google Sheets"
            >
              <Settings className="w-4 h-4" />
            </button>
          </nav>
        </div>

        {/* Mobile Info Bar (Date, Time, GPS) */}
        <div className="flex md:hidden items-center justify-between py-2 border-t border-slate-100 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-indigo-600" />
            <span className="font-mono font-bold text-slate-900">{timeString}</span>
            <span className="text-slate-500">({dateNum} {monthName} {yearBE})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className={`w-3.5 h-3.5 ${currentGeo?.inOfficeZone ? 'text-emerald-600' : 'text-amber-600'}`} />
            <span className={currentGeo?.inOfficeZone ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
              {currentGeo?.inOfficeZone ? 'ในหน่วยงาน' : 'GPS พร้อม'}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
