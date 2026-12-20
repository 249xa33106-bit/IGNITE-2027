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
  const department = url.searchParams.get("department")?.trim() || "";
  const year = url.searchParams.get("year")?.trim() || "";
  const category = url.searchParams.get("category")?.trim() || "";
  const status = url.searchParams.get("status")?.trim() || "";
  const ids = url.searchParams.get("ids")?.trim() || "";

  const event = await getActiveEvent();
  const supabase = createSupabaseAdminClient();

  let query = supabase
    .from("teams")
    .select("*, team_members(*)")
    .eq("event_id", event.id)
    .order("created_at", { ascending: false });

  if (department) query = query.eq("department", department);
  if (year) query = query.eq("academic_year", year);
  if (category) query = query.eq("category", category);
  if (status) query = query.eq("registration_status", status);
  if (ids) {
    const idList = ids.split(",").map((s) => s.trim()).filter(Boolean);
    if (idList.length > 0) query = query.in("id", idList);
  }

  const { data: teams, error } = await query;
  if (error) {
    return NextResponse.json({ error: "Failed to query registrations for export." }, { status: 500 });
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = event.organization;
  workbook.created = new Date();

  const exportedAt = new Date().toISOString();

  // Sheet 1: Team Registrations
  const teamsSheet = workbook.addWorksheet("Team Registrations");
  teamsSheet.columns = [
    { header: "Registration ID", key: "registration_id", width: 18 },
    { header: "Team Name", key: "team_name", width: 24 },
    { header: "Project Title", key: "project_title", width: 28 },
    { header: "Category", key: "category", width: 18 },
    { header: "Team Leader", key: "leader_name", width: 22 },
    { header: "Leader Email", key: "leader_email", width: 28 },
    { header: "College", key: "college", width: 28 },
    { header: "Department", key: "department", width: 20 },
    { header: "Academic Year", key: "academic_year", width: 16 },
    { header: "Verification Status", key: "email_verified", width: 18 },
    { header: "Registration Status", key: "registration_status", width: 20 },
    { header: "Registration Date", key: "created_at", width: 22 },
  ];

  // Metadata banner rows above table? Keep header row clean at row 1 for easy Excel filtering
  const headerStyle = {
    font: { bold: true, color: { argb: "FFFFFFFF" }, size: 11 },
    fill: { type: "pattern" as const, pattern: "solid" as const, fgColor: { argb: "FF10213A" } },
    alignment: { vertical: "middle" as const, horizontal: "left" as const },
  };
  teamsSheet.getRow(1).eachCell((cell) => {
    cell.font = headerStyle.font;
    cell.fill = headerStyle.fill;
    cell.alignment = headerStyle.alignment;
  });
  teamsSheet.getRow(1).height = 24;

  // Sheet 2: Team Members
  const membersSheet = workbook.addWorksheet("Team Members");
  membersSheet.columns = [
    { header: "Registration ID", key: "registration_id", width: 18 },
    { header: "Team Name", key: "team_name", width: 24 },
    { header: "Member Name", key: "member_name", width: 24 },
    { header: "Member Email", key: "member_email", width: 28 },
    { header: "Department", key: "department", width: 20 },
    { header: "Academic Year", key: "academic_year", width: 16 },
    { header: "Role", key: "role", width: 12 },
  ];
  membersSheet.getRow(1).eachCell((cell) => {
    cell.font = headerStyle.font;
    cell.fill = headerStyle.fill;
    cell.alignment = headerStyle.alignment;
  });
  membersSheet.getRow(1).height = 24;

  for (const t of teams || []) {
    teamsSheet.addRow({
      registration_id: t.registration_id || "PENDING",
      team_name: t.team_name,
      project_title: t.project_title,
      category: t.category,
      leader_name: t.leader_name,
      leader_email: t.leader_email,
      college: t.college,
      department: t.department,
      academic_year: t.academic_year,
      email_verified: t.email_verified ? "Verified" : "Unverified",
      registration_status: t.registration_status,
      created_at: new Date(t.created_at).toISOString().replace("T", " ").slice(0, 19),
    });

    for (const m of t.team_members || []) {
      membersSheet.addRow({
        registration_id: t.registration_id || "PENDING",
        team_name: t.team_name,
        member_name: m.member_name,
        member_email: m.member_email,
        department: m.department,
        academic_year: m.academic_year,
        role: m.is_leader ? "Leader" : "Member",
      });
    }
  }

  // Add subtle export metadata footer on Sheet 1
  teamsSheet.addRow([]);
  teamsSheet.addRow([`Event: ${event.name}`, `Exported At: ${exportedAt}`, `Total Teams: ${(teams || []).length}`]);

  const buffer = await workbook.xlsx.writeBuffer();

  await logAdminAction({
    admin,
    action: "excel_export",
    entityType: "export",
    metadata: { teamCount: (teams || []).length, department, year, category, status },
  });

  const filename = `${event.id_prefix}-registrations-${new Date().toISOString().slice(0, 10)}.xlsx`;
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
