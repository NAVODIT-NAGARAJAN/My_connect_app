
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:my_connect_mobile/app/app.dart';

// Helper function to log in and open Lead Management.

Future<void> loginAndOpenLeadList(WidgetTester tester) async {
  await tester.pumpWidget(const MyConnectApp());

  final fields = find.byType(TextFormField);

  await tester.enterText(fields.at(0), 'EMP001');
  await tester.enterText(fields.at(1), 'password123');

  await tester.tap(find.text('Sign In'));
  await tester.pumpAndSettle();

  // Find the Leads quick action.
  final leadsAction = find.text('Leads');

  // Scroll the Dashboard until the Leads action is visible.
  await tester.ensureVisible(leadsAction);
  await tester.pumpAndSettle();

  // Tap Leads and open the Lead List screen.
  await tester.tap(leadsAction);
  await tester.pumpAndSettle();
}


void main() {
  // TEST 1: Login screen
  testWidgets('MY CONNECT login screen test',
      (WidgetTester tester) async {
    await tester.pumpWidget(const MyConnectApp());

    expect(find.text('MY CONNECT'), findsOneWidget);
    expect(find.text('Employee ID / Email'), findsOneWidget);
    expect(find.text('Password'), findsOneWidget);
    expect(find.text('Sign In'), findsOneWidget);
  });

  // TEST 2: Login navigation
  testWidgets('Login navigates to dashboard after valid input',
      (WidgetTester tester) async {
    await tester.pumpWidget(const MyConnectApp());

    final fields = find.byType(TextFormField);

    await tester.enterText(fields.at(0), 'EMP001');
    await tester.enterText(fields.at(1), 'password123');

    await tester.tap(find.text('Sign In'));
    await tester.pumpAndSettle();

    expect(find.text("Today's Overview"), findsOneWidget);
    expect(find.text('Assigned Leads'), findsOneWidget);
  });

  // TEST 3: Dashboard opens Lead List
  testWidgets('Dashboard navigates to Lead List',
      (WidgetTester tester) async {
    await loginAndOpenLeadList(tester);

    expect(
      find.text('Manage your assigned leads'),
      findsOneWidget,
    );

    expect(find.text('4 leads found'), findsOneWidget);
  });

  // TEST 4: Lead search
  testWidgets('Lead search filters by lead ID',
      (WidgetTester tester) async {
    await loginAndOpenLeadList(tester);

    final searchField = find.byType(TextField);

    await tester.enterText(searchField, 'LEAD002');
    await tester.pumpAndSettle();

    expect(find.text('1 leads found'), findsOneWidget);
    expect(find.text('Priya Sharma'), findsOneWidget);
    expect(find.text('Arun Kumar'), findsNothing);
  });

  // TEST 5: Lead status filtering
  testWidgets('Lead status filter displays interested leads',
      (WidgetTester tester) async {
    await loginAndOpenLeadList(tester);

    await tester.tap(find.text('Interested'));
    await tester.pumpAndSettle();

    expect(find.text('1 leads found'), findsOneWidget);
    expect(find.text('Karthik Raj'), findsOneWidget);
    expect(find.text('Arun Kumar'), findsNothing);
  });

  // TEST 6: Empty search results
  testWidgets('Lead search displays empty state',
      (WidgetTester tester) async {
    await loginAndOpenLeadList(tester);

    await tester.enterText(
      find.byType(TextField),
      'Unknown Customer',
    );

    await tester.pumpAndSettle();

    expect(find.text('0 leads found'), findsOneWidget);
    expect(find.text('No leads found'), findsOneWidget);
  });

  // TEST 7: Lead Details navigation
  testWidgets('Selecting a lead opens Lead Details',
      (WidgetTester tester) async {
    await loginAndOpenLeadList(tester);

    final arunName = find.text('Arun Kumar');

    await tester.ensureVisible(arunName);
    await tester.pumpAndSettle();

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
