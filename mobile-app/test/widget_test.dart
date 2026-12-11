import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:my_connect_mobile/app/app.dart';
import 'package:my_connect_mobile/features/auth/data/auth_repository.dart';
import 'package:my_connect_mobile/features/auth/data/auth_session_controller.dart';
import 'package:my_connect_mobile/features/auth/models/auth_session.dart';
import 'package:my_connect_mobile/features/auth/models/employee_profile.dart';
import 'package:my_connect_mobile/features/dashboard/data/dashboard_repository.dart';
import 'package:my_connect_mobile/features/dashboard/models/dashboard_report.dart';
import 'package:my_connect_mobile/features/leads/data/lead_repository.dart';
import 'package:my_connect_mobile/features/leads/models/lead_model.dart';

class _FakeDashboardRepository extends DashboardRepository {
  @override
  Future<DashboardReport> fetchOverview({
    required EmployeeProfile employee,
    DateTime? from,
    DateTime? to,
  }) async {
    return DashboardReport(
      leads: 25,
      calls: 18,
      answeredCalls: 10,
      missedCalls: 2,
      followUpsDue: 6,
      employee: employee,
    );
  }
}

class _FakeLeadRepository extends LeadRepository {
  static final _leads = [
    const LeadModel(id: 'LEAD001', title: 'Product information', customerId: 'customer-1', customerName: 'Arun Kumar', phoneNumber: '0000000001', email: 'arun@example.com', companyName: 'ABC Technologies', status: 'New', source: 'Website', notes: 'Requested product information.'),
    const LeadModel(id: 'LEAD002', title: 'Initial conversation', customerId: 'customer-2', customerName: 'Priya Sharma', phoneNumber: '0000000002', email: 'priya@example.com', companyName: 'XYZ Solutions', status: 'Contacted', source: 'Referral', notes: 'Initial conversation completed.'),
    const LeadModel(id: 'LEAD003', title: 'Product interest', customerId: 'customer-3', customerName: 'Karthik Raj', phoneNumber: '0000000003', email: 'karthik@example.com', companyName: 'Tech Innovations', status: 'Qualified', source: 'Advertisement', notes: 'Interested in learning more.'),
    const LeadModel(id: 'LEAD004', title: 'Follow-up discussion', customerId: 'customer-4', customerName: 'Divya Kumar', phoneNumber: '0000000004', email: 'divya@example.com', companyName: 'Demo Enterprises', status: 'Contacted', source: 'Website', notes: 'Requested a follow-up discussion.'),
  ];

  @override
  Future<LeadPage> fetchLeads({
    int page = 1,
    int limit = 25,
    String? search,
    String? status,
  }) async {
    final query = search?.toLowerCase() ?? '';
    final filtered = _leads.where((lead) {
      final matchesSearch = query.isEmpty ||
          lead.customerName.toLowerCase().contains(query) ||
          lead.phoneNumber.toLowerCase().contains(query) ||
          lead.id.toLowerCase().contains(query);
      final matchesStatus = status == null ||
          lead.status.toLowerCase() == status.toLowerCase();
      return matchesSearch && matchesStatus;
    }).toList();
    return LeadPage(leads: filtered, page: 1, limit: limit, total: filtered.length, pages: filtered.isEmpty ? 0 : 1);
  }
}

class _FakeAuthRepository extends AuthRepository {
  static const employee = EmployeeProfile(
    id: 'employee-id',
    employeeId: 'EMP001',
    name: 'Navodit',
    role: 'employee',
    organizationId: 'organization-id',
    branchId: 'branch-id',
    isActive: true,
  );

  @override
  Future<AuthSession> login({required String employeeId, required String password, String? organizationCode}) async {
    return const AuthSession(token: 'test-token', employee: employee);
  }

  @override
  Future<bool> hasStoredToken() async => false;
}

MyConnectApp buildTestApp() {
  return MyConnectApp(
    authController: AuthSessionController(repository: _FakeAuthRepository()),
    dashboardRepository: _FakeDashboardRepository(),
    leadRepository: _FakeLeadRepository(),
  );
}

Future<void> loginAndOpenLeadList(WidgetTester tester) async {
  await tester.pumpWidget(buildTestApp());
  final fields = find.byType(TextFormField);
  await tester.enterText(fields.at(0), 'EMP001');
  await tester.enterText(fields.at(1), 'password123');
  await tester.tap(find.text('Sign In'));
  await tester.pumpAndSettle();
  final scrollable = find.byType(Scrollable).first;
  final leadsAction = find.text('Leads', skipOffstage: false);
  await tester.scrollUntilVisible(leadsAction, 300, scrollable: scrollable);
  await tester.pumpAndSettle();
  await tester.tap(find.text('Leads'));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('MY CONNECT login screen test', (WidgetTester tester) async {
    await tester.pumpWidget(buildTestApp());
    await tester.pumpAndSettle();
    expect(find.text('MY CONNECT'), findsOneWidget);
    expect(find.text('Employee ID'), findsOneWidget);
    expect(find.text('Password'), findsOneWidget);
    expect(find.text('Sign In'), findsOneWidget);
  });

  testWidgets('Login navigates to dashboard after valid input', (WidgetTester tester) async {
    await tester.pumpWidget(buildTestApp());
    await tester.pumpAndSettle();
    final fields = find.byType(TextFormField);
    await tester.enterText(fields.at(0), 'EMP001');
    await tester.enterText(fields.at(1), 'password123');
    await tester.tap(find.text('Sign In'));
    await tester.pumpAndSettle();
    expect(find.text("Today's Overview"), findsOneWidget);
    expect(find.text('Assigned Leads'), findsOneWidget);
  });

  testWidgets('Dashboard navigates to Lead List', (WidgetTester tester) async {
    await loginAndOpenLeadList(tester);
    expect(find.text('Manage your assigned leads'), findsOneWidget);
    expect(find.text('4 leads found'), findsOneWidget);
  });

  testWidgets('Lead search filters by lead ID', (WidgetTester tester) async {
    await loginAndOpenLeadList(tester);
    await tester.enterText(find.byType(TextField), 'LEAD002');
    await tester.tap(find.byIcon(Icons.arrow_forward));
    await tester.pumpAndSettle();
    expect(find.text('1 leads found'), findsOneWidget);
    expect(find.text('Priya Sharma'), findsOneWidget);
    expect(find.text('Arun Kumar'), findsNothing);
  });

  testWidgets('Lead status filter displays contacted leads', (WidgetTester tester) async {
    await loginAndOpenLeadList(tester);
    await tester.tap(find.text('Contacted').first);
    await tester.pumpAndSettle();
    expect(find.text('2 leads found'), findsOneWidget);
    expect(find.text('Priya Sharma'), findsOneWidget);
    expect(find.text('Arun Kumar'), findsNothing);
  });

  testWidgets('Lead search displays empty state', (WidgetTester tester) async {
    await loginAndOpenLeadList(tester);
    await tester.enterText(find.byType(TextField), 'Unknown Customer');
    await tester.tap(find.byIcon(Icons.arrow_forward));
    await tester.pumpAndSettle();
    expect(find.text('0 leads found'), findsOneWidget);
    expect(find.text('No leads found'), findsOneWidget);
  });

  testWidgets('Selecting a lead opens Lead Details', (WidgetTester tester) async {
    await loginAndOpenLeadList(tester);
    final arunName = find.text('Arun Kumar');
    await tester.ensureVisible(arunName);
    await tester.tap(arunName);
    await tester.pumpAndSettle();
    expect(find.text('Lead Details'), findsOneWidget);
    expect(find.text('Arun Kumar'), findsOneWidget);
    expect(find.text('Contact Information'), findsOneWidget);
    expect(find.text('Company Information'), findsOneWidget);
    expect(find.text('Lead Information'), findsOneWidget);
    expect(find.text('Notes'), findsOneWidget);
  });
}
