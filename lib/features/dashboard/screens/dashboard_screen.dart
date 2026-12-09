
import 'package:material_ui/material_ui.dart';

import '../data/dashboard_demo_data.dart';
import '../widgets/dashboard_header.dart';
import '../widgets/summary_card.dart';
import '../widgets/quick_actions.dart';
import '../widgets/recent_activities.dart';

import '../../calling/screens/calling_screen.dart';
import '../../follow_ups/screens/follow_ups_screen.dart';
import '../../call_history/screens/call_history_screen.dart';
import '../../notifications/data/notification_demo_data.dart';
import '../../notifications/screens/notifications_screen.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() =>
      _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  // Open a module and refresh the dashboard after returning.
  Future<void> _openModule(Widget screen) async {
    await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => screen,
      ),
    );

    if (!mounted) return;

    setState(() {});
  }

  // Open Notifications.
  Future<void> _openNotifications() async {
    await _openModule(const NotificationsScreen());
  }

  // Open Leads.
  Future<void> _openLeads() async {
    await Navigator.pushNamed(context, '/leads');

    if (!mounted) return;

    setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final summary = DashboardDemoData.summary;

    final activities = DashboardDemoData.recentActivities;

    final unreadCount = NotificationDemoData.unreadCount;

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'MY CONNECT',
          style: TextStyle(
            fontWeight: FontWeight.bold,
            color: Color(0xFF2457C5),
          ),
        ),
        automaticallyImplyLeading: false,

        // Notification bell with unread count.
        actions: [
          IconButton(
            onPressed: _openNotifications,
            tooltip: 'Notifications',
            icon: Stack(
              clipBehavior: Clip.none,
              children: [
                const Icon(
                  Icons.notifications_none_outlined,
                  size: 27,
                  color: Color(0xFF2457C5),
                ),

                if (unreadCount > 0)
                  Positioned(
                    right: -6,
                    top: -5,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 5,
                        vertical: 2,
                      ),
                      constraints: const BoxConstraints(
                        minWidth: 17,
                        minHeight: 17,
                      ),
                      decoration: const BoxDecoration(
                        color: Color(0xFFDC2626),
                        shape: BoxShape.circle,
                      ),
                      child: Center(
                        child: Text(
                          unreadCount > 99
                              ? '99+'
                              : unreadCount.toString(),
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 9,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),

          const SizedBox(width: 8),
        ],
      ),

      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              DashboardHeader(
                summary: summary,
              ),

              const SizedBox(height: 25),

              const Text(
                "Today's Overview",
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF101828),
                ),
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
                  SummaryCard(
                    title: 'Assigned Leads',
                    value: summary.assignedLeads,
                    icon: Icons.people_alt_outlined,
                    color: const Color(0xFF2457C5),
                  ),

                  SummaryCard(
                    title: 'Incoming Calls',
                    value: summary.incomingCalls,
                    icon: Icons.phone_in_talk_outlined,
                    color: const Color(0xFF16A36A),
                  ),

                  SummaryCard(
                    title: 'Outgoing Calls',
                    value: summary.outgoingCalls,
                    icon: Icons.phone_callback_outlined,
                    color: const Color(0xFFD97706),
                  ),

                  SummaryCard(
                    title: 'Pending Follow-ups',
                    value: summary.pendingFollowUps,
                    icon: Icons.calendar_month_outlined,
                    color: const Color(0xFF9333EA),
                  ),
                ],
              ),

              const SizedBox(height: 28),

              QuickActions(
                onLeadsTap: _openLeads,

                onCallingTap: () {
                  _openModule(const CallingScreen());
                },

                onFollowUpsTap: () {
                  _openModule(const FollowUpsScreen());
                },

                onCallHistoryTap: () {
                  _openModule(const CallHistoryScreen());
                },
              ),

              const SizedBox(height: 28),

              RecentActivities(
                activities: activities,
              ),

              const SizedBox(height: 20),
            ],
          ),
        ),
      ),
    );
  }
}
