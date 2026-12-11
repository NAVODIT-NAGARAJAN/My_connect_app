import 'package:material_ui/material_ui.dart';

import '../../../models/dashboard_summary.dart';
import '../../../models/recent_activity.dart';
import '../../auth/auth_scope.dart';
import '../data/dashboard_repository.dart';
import '../models/dashboard_report.dart';
import '../widgets/dashboard_header.dart';
import '../widgets/summary_card.dart';
import '../widgets/quick_actions.dart';
import '../widgets/recent_activities.dart';

import '../../calling/screens/calling_screen.dart';
import '../../follow_ups/data/follow_up_repository.dart';
import '../../follow_ups/screens/follow_ups_screen.dart';
import '../../call_history/data/call_history_repository.dart';
import '../../call_history/screens/call_history_screen.dart';
import '../../notifications/screens/notifications_screen.dart';

class DashboardScreen extends StatefulWidget {
  final DashboardRepository? repository;
  final CallHistoryRepository? callHistoryRepository;
  final FollowUpRepository? followUpRepository;

  const DashboardScreen({
    super.key,
    this.repository,
    this.callHistoryRepository,
    this.followUpRepository,
  });

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  late final DashboardRepository _repository;
  DashboardReport? _report;
  String? _errorMessage;
  bool _isLoading = true;
  bool _didLoad = false;

  @override
  void initState() {
    super.initState();
    _repository = widget.repository ?? DashboardRepository();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_didLoad) {
      _didLoad = true;
      _loadDashboard();
    }
  }

  Future<void> _loadDashboard() async {
    final employee = AuthScope.of(context).employee;
    if (employee == null) return;

    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final report = await _repository.fetchOverview(employee: employee);
      if (!mounted) return;
      setState(() => _report = report);
    } on FormatException {
      if (!mounted) return;
      setState(() => _errorMessage = 'The server returned invalid dashboard data.');
    } catch (error) {
      if (!mounted) return;
      setState(() => _errorMessage = error.toString());
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _openModule(Widget screen) async {
    await Navigator.push(
      context,
      MaterialPageRoute(builder: (context) => screen),
    );
    if (mounted) await _loadDashboard();
  }

  Future<void> _openNotifications() => _openModule(const NotificationsScreen());

  Future<void> _openLeads() async {
    await Navigator.pushNamed(context, '/leads');
    if (mounted) await _loadDashboard();
  }

  @override
  Widget build(BuildContext context) {
    final report = _report;
    final summary = report?.toSummary();
    final activities = report?.recentActivities ?? const [];

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'MY CONNECT',
          style: TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF2457C5)),
        ),
        automaticallyImplyLeading: false,
        actions: [
          IconButton(
            onPressed: _openNotifications,
            tooltip: 'Notifications',
            icon: const Icon(
              Icons.notifications_none_outlined,
              size: 27,
              color: Color(0xFF2457C5),
            ),
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: _loadDashboard,
          child: _buildBody(summary, activities),
        ),
      ),
    );
  }

  Widget _buildBody(DashboardSummary? summary, List<RecentActivity> activities) {
    if (_isLoading && summary == null) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          SizedBox(height: 280),
          Center(child: CircularProgressIndicator()),
        ],
      );
    }

    if (_errorMessage != null && summary == null) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(24),
        children: [
          const SizedBox(height: 180),
          const Icon(Icons.cloud_off, size: 52, color: Color(0xFF98A2B3)),
          const SizedBox(height: 16),
          const Text(
            'Dashboard unavailable',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 8),
          Text(_errorMessage!, textAlign: TextAlign.center),
          const SizedBox(height: 20),
          ElevatedButton(onPressed: _loadDashboard, child: const Text('Retry')),
        ],
      );
    }

    if (summary == null) return const SizedBox.shrink();

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(20),
      children: [
        DashboardHeader(summary: summary),
        const SizedBox(height: 25),
        const Text(
          "Today's Overview",
          style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: Color(0xFF101828)),
        ),
        const SizedBox(height: 16),
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          crossAxisSpacing: 12,
          mainAxisSpacing: 12,
          childAspectRatio: 1.05,
          children: [
            SummaryCard(title: 'Assigned Leads', value: summary.assignedLeads, icon: Icons.people_alt_outlined, color: const Color(0xFF2457C5)),
            SummaryCard(title: 'Total Calls', value: summary.totalCalls, icon: Icons.phone_in_talk_outlined, color: const Color(0xFF16A36A)),
            SummaryCard(title: 'Answered Calls', value: summary.answeredCalls, icon: Icons.phone_callback_outlined, color: const Color(0xFFD97706)),
            SummaryCard(title: 'Follow-ups Due', value: summary.pendingFollowUps, icon: Icons.calendar_month_outlined, color: const Color(0xFF9333EA)),
          ],
        ),
        const SizedBox(height: 28),
        QuickActions(
          onLeadsTap: _openLeads,
          onCallingTap: () => _openModule(const CallingScreen()),
          onFollowUpsTap: () => _openModule(
            FollowUpsScreen(repository: widget.followUpRepository),
          ),
          onCallHistoryTap: () => _openModule(
            CallHistoryScreen(repository: widget.callHistoryRepository),
          ),
        ),
        const SizedBox(height: 28),
        RecentActivities(activities: activities),
        const SizedBox(height: 20),
      ],
    );
  }
}
