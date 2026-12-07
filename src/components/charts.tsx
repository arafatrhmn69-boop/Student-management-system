"use client";

import { useId, useState } from "react";
import type { DashboardData, TrendPoint } from "@/lib/types";

export function Sparkline({ values, color = "#7c5cfc" }: { values: number[]; color?: string }) {
  const width = 92;
  const height = 34;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const points = values.map((value, index) => `${(index / Math.max(values.length - 1, 1)) * width},${height - ((value - min) / Math.max(max - min, 1)) * (height - 5) - 2}`).join(" ");
  return (
    <svg className="sparkline" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <polyline points={points} fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function EnrollmentChart({ data }: { data: TrendPoint[] }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const gradientId = useId().replaceAll(":", "");
  const width = 720;
  const height = 260;
  const padding = { top: 24, right: 24, bottom: 36, left: 42 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const maxStudents = Math.max(8, ...data.map((point) => point.students));
  const maxAttendance = 100;
  const x = (index: number) => padding.left + (index / Math.max(data.length - 1, 1)) * chartWidth;
  const yStudents = (value: number) => padding.top + chartHeight - (value / maxStudents) * chartHeight;
  const yAttendance = (value: number) => padding.top + chartHeight - (value / maxAttendance) * chartHeight;
  const line = data.map((point, index) => `${x(index)},${yStudents(point.students)}`).join(" ");
  const attendanceLine = data.map((point, index) => `${x(index)},${yAttendance(point.attendance)}`).join(" ");
  const area = `${padding.left},${padding.top + chartHeight} ${line} ${x(data.length - 1)},${padding.top + chartHeight}`;

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} className="enrollment-chart" role="img" aria-label="Student enrollment and attendance trend">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7c5cfc" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#7c5cfc" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((tick) => {
          const y = padding.top + (tick / 4) * chartHeight;
          return <g key={tick}><line x1={padding.left} x2={width - padding.right} y1={y} y2={y} stroke="#ececf3" strokeDasharray="4 5" /><text x={padding.left - 12} y={y + 4} textAnchor="end" className="chart-axis-label">{Math.round(maxStudents * (1 - tick / 4))}</text></g>;
        })}
        <polygon points={area} fill={`url(#${gradientId})`} />
        <polyline points={line} fill="none" stroke="#7c5cfc" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={attendanceLine} fill="none" stroke="#2fc6a2" strokeWidth="2.5" strokeDasharray="6 6" strokeLinecap="round" strokeLinejoin="round" />
        {data.map((point, index) => (
          <g key={point.label} onMouseEnter={() => setHovered(index)} onMouseLeave={() => setHovered(null)}>
            <rect x={x(index) - 38} y={padding.top} width="76" height={chartHeight} fill="transparent" />
            <circle cx={x(index)} cy={yStudents(point.students)} r={hovered === index ? 6 : 4} fill="white" stroke="#7c5cfc" strokeWidth="3" />
            <circle cx={x(index)} cy={yAttendance(point.attendance)} r={hovered === index ? 5 : 3} fill="white" stroke="#2fc6a2" strokeWidth="2" />
            <text x={x(index)} y={height - 10} textAnchor="middle" className="chart-axis-label">{point.label}</text>
            {hovered === index && (
              <g transform={`translate(${Math.min(Math.max(x(index) - 65, 8), width - 138)}, ${Math.max(yStudents(point.students) - 68, 4)})`}>
                <rect width="130" height="56" rx="10" fill="#25213b" />
                <text x="12" y="21" fill="white" fontSize="11" fontWeight="600">{point.label} overview</text>
                <text x="12" y="41" fill="#c9c3e6" fontSize="10">{point.students} enrolled · {point.attendance}% present</text>
              </g>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

export function AttendanceDonut({ data }: { data: DashboardData["attendanceBreakdown"] }) {
  const total = data.present + data.late + data.absent || 1;
  const present = (data.present / total) * 100;
  const late = (data.late / total) * 100;
  const absent = (data.absent / total) * 100;
  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  const presentLength = (present / 100) * circumference;
  const lateLength = (late / 100) * circumference;
  const absentLength = (absent / 100) * circumference;
  return (
    <div className="donut-layout">
      <div className="donut-chart">
        <svg viewBox="0 0 160 160" role="img" aria-label="Attendance breakdown">
          <circle cx="80" cy="80" r={radius} fill="none" stroke="#f0eff6" strokeWidth="16" />
          <circle cx="80" cy="80" r={radius} fill="none" stroke="#7c5cfc" strokeWidth="16" strokeDasharray={`${presentLength} ${circumference - presentLength}`} strokeDashoffset="0" transform="rotate(-90 80 80)" strokeLinecap="round" />
          <circle cx="80" cy="80" r={radius} fill="none" stroke="#ffb84d" strokeWidth="16" strokeDasharray={`${lateLength} ${circumference - lateLength}`} strokeDashoffset={-presentLength} transform="rotate(-90 80 80)" strokeLinecap="round" />
          <circle cx="80" cy="80" r={radius} fill="none" stroke="#fb7185" strokeWidth="16" strokeDasharray={`${absentLength} ${circumference - absentLength}`} strokeDashoffset={-(presentLength + lateLength)} transform="rotate(-90 80 80)" strokeLinecap="round" />
        </svg>
        <div className="donut-center"><strong>{Math.round(present + late)}%</strong><span>Attendance</span></div>
      </div>
      <div className="donut-legend">
        <div><span className="legend-dot dot-violet" /><span>Present</span><strong>{data.present}</strong></div>
        <div><span className="legend-dot dot-amber" /><span>Late</span><strong>{data.late}</strong></div>
        <div><span className="legend-dot dot-rose" /><span>Absent</span><strong>{data.absent}</strong></div>
      </div>
    </div>
  );
}

export function GradeBars({ data }: { data: DashboardData["gradeDistribution"] }) {
  const total = data.reduce((sum, item) => sum + item.value, 0) || 1;
  return (
    <div className="grade-bars">
      {data.map((item) => (
        <div className="grade-bar-row" key={item.label}>
          <div className="grade-bar-label"><span>{item.label}</span><strong>{item.value}</strong></div>
          <div className="progress-track"><span style={{ width: `${(item.value / total) * 100}%`, background: item.color }} /></div>
        </div>
      ))}
    </div>
  );
}

export function AttendanceBars({ data }: { data: DashboardData["attendanceTrend"] }) {
  return (
    <div className="attendance-bars">
      {data.map((item) => (
        <div className="attendance-bar-col" key={item.label}>
          <span className="attendance-bar-value">{item.value}%</span>
          <div className="attendance-bar-track"><span style={{ height: `${item.value}%` }} /></div>
          <span className="attendance-bar-label">{item.label}</span>
        </div>
      ))}
    </div>
  );
}
