import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { requireAdmin, logAdminAction } from "@/lib/auth";
import { getActiveEvent } from "@/lib/events";

export async function GET(request: Request) {
  const { admin, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  const url = new URL(request.url);
  const category = url.searchParams.get("category")?.trim() || "";
  const year = url.searchParams.get("year")?.trim() || "";
  const status = url.searchParams.get("status")?.trim() || "confirmed";

  const event = await getActiveEvent();
  const supabase = createSupabaseAdminClient();

  let query = supabase
    .from("teams")
    .select("id, registration_id, team_name, leader_name, college, department, academic_year, registration_status, team_members(member_name, department, academic_year, is_leader)")
    .eq("event_id", event.id)
    .order("registration_id", { ascending: true });

  if (status) query = query.eq("registration_status", status);
  if (category) query = query.eq("category", category);
  if (year) query = query.eq("academic_year", year);

  const { data: teams, error } = await query;
  if (error) {
    return NextResponse.json({ error: "Failed to query teams for attendance sheet." }, { status: 500 });
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = event.organization;
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Attendance Sheet", {
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  // Title banner
  sheet.mergeCells("A1:G1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = `${event.name} — Attendance Sheet`;
  titleCell.font = { bold: true, size: 15, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF10213A" } };
  titleCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(1).height = 30;

  // Subtitle / event info
  sheet.mergeCells("A2:G2");
  const subCell = sheet.getCell("A2");
  subCell.value = `Venue: ${event.venue}   |   Generated: ${new Date().toISOString().slice(0, 10)}   |   Total Teams: ${(teams || []).length}`;
  subCell.font = { size: 10, color: { argb: "FF334155" } };
  subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEAF2FF" } };
  subCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(2).height = 20;

  // Column definitions
  sheet.columns = [
    { key: "team_id", width: 18 },
    { key: "name", width: 28 },
    { key: "role", width: 14 },
    { key: "college", width: 28 },
    { key: "department", width: 18 },
    { key: "year", width: 14 },
    { key: "signature", width: 28 },
  ];

  // Table header row (row 3)
  const headerRow = sheet.addRow([
    "Team ID",
    "Team Leader / Member Name",
    "Role",
    "College",
    "Department",
    "Year",
    "Signature",
  ]);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, size: 11, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = {
      top: { style: "thin", color: { argb: "FF94A3B8" } },
      left: { style: "thin", color: { argb: "FF94A3B8" } },
      bottom: { style: "thin", color: { argb: "FF94A3B8" } },
      right: { style: "thin", color: { argb: "FF94A3B8" } },
    };
  });

  const thinBorder = {
    top: { style: "thin" as const, color: { argb: "FFCBD5E1" } },
    left: { style: "thin" as const, color: { argb: "FFCBD5E1" } },
    bottom: { style: "thin" as const, color: { argb: "FFCBD5E1" } },
    right: { style: "thin" as const, color: { argb: "FFCBD5E1" } },
  };

  for (const t of teams || []) {
    const teamId = t.registration_id || "PENDING";
    const members = Array.isArray(t.team_members) ? [...t.team_members] : [];
    // Sort so Team Leader ALWAYS appears first, teammates below
    members.sort((a, b) => Number(Boolean(b.is_leader)) - Number(Boolean(a.is_leader)));

    if (members.length === 0) {
      const row = sheet.addRow([
        teamId,
        t.leader_name,
        "Leader",
        t.college,
        t.department,
        t.academic_year,
        "",
      ]);
      row.height = 30;
      row.eachCell((cell) => {
        cell.border = thinBorder;
        cell.alignment = { vertical: "middle", horizontal: "left" };
      });
      continue;
    }

    members.forEach((m, idx) => {
      const isLeader = Boolean(m.is_leader) || idx === 0;
      const row = sheet.addRow([
        isLeader ? teamId : "",
        m.member_name,
        isLeader ? "Leader" : "Teammate",
        t.college,
        m.department || t.department,
        m.academic_year || t.academic_year,
        "",
      ]);
      row.height = 30;
      row.eachCell((cell, colNum) => {
        cell.border = thinBorder;
        cell.alignment = { vertical: "middle", horizontal: colNum === 3 ? "center" : "left" };
        if (isLeader) {
          cell.font = { bold: colNum === 1 || colNum === 2, size: 10.5, color: { argb: "FF10213A" } };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
        } else {
          cell.font = { size: 10, color: { argb: "FF334155" } };
        }
      });
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();

  await logAdminAction({
    admin,
    action: "attendance_sheet_export",
    entityType: "export",
    metadata: { teamCount: (teams || []).length, status, category, year },
  });

  const filename = `${event.id_prefix}-attendance-sheet-${new Date().toISOString().slice(0, 10)}.xlsx`;
  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
