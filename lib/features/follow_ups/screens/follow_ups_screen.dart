
import 'package:material_ui/material_ui.dart';

import '../data/follow_up_demo_data.dart';
import '../models/follow_up_model.dart';
import '../widgets/follow_up_card.dart';
import '../widgets/follow_up_filter.dart';

import '../../notifications/data/notification_demo_data.dart';
import '../../notifications/models/notification_model.dart';

class FollowUpsScreen extends StatefulWidget {
  const FollowUpsScreen({super.key});

  @override
  State<FollowUpsScreen> createState() =>
      _FollowUpsScreenState();
}

class _FollowUpsScreenState extends State<FollowUpsScreen> {
  // Currently selected filter.
  FollowUpFilter _selectedFilter = FollowUpFilter.all;

  // Retrieve all saved follow-ups.
  List<FollowUpModel> get _allFollowUps {
    return FollowUpDemoData.followUps;
  }

  // Calculate pending follow-ups.
  int get _pendingCount {
    return _allFollowUps
        .where(
          (item) => item.status == FollowUpStatus.pending,
        )
        .length;
  }

  // Calculate today's follow-ups.
  int get _todayCount {
    return _allFollowUps
        .where(
          (item) =>
              item.status == FollowUpStatus.pending &&
              item.isToday,
        )
        .length;
  }

  // Calculate overdue follow-ups.
  int get _overdueCount {
    return _allFollowUps
        .where((item) => item.isOverdue)
        .length;
  }

  // Calculate completed follow-ups.
  int get _completedCount {
    return _allFollowUps
        .where(
          (item) => item.status == FollowUpStatus.completed,
        )
        .length;
  }

  // Return follow-ups according to selected filter.
  List<FollowUpModel> _getFilteredFollowUps() {
    final filteredFollowUps = _allFollowUps.where((followUp) {
      switch (_selectedFilter) {
        case FollowUpFilter.all:
          return true;

        case FollowUpFilter.today:
          return followUp.status == FollowUpStatus.pending &&
              followUp.isToday;

        case FollowUpFilter.upcoming:
          return followUp.isUpcoming;

        case FollowUpFilter.overdue:
          return followUp.isOverdue;

        case FollowUpFilter.completed:
          return followUp.status == FollowUpStatus.completed;
      }
    }).toList();

    // Display scheduled activities in date order.
    filteredFollowUps.sort(
      (first, second) =>
          first.scheduledAt.compareTo(second.scheduledAt),
    );

    return filteredFollowUps;
  }

  // Change the selected filter.
  void _onFilterChanged(FollowUpFilter filter) {
    setState(() {
      _selectedFilter = filter;
    });
  }

  // Mark a follow-up as completed.
  Future<void> _markCompleted(
    FollowUpModel followUp,
  ) async {
    final shouldComplete = await showDialog<bool>(
      context: context,
      builder: (dialogContext) {
        return AlertDialog(
          title: const Text('Complete Follow-up?'),
          content: Text(
            'Have you completed the follow-up with '
            '${followUp.customerName}?',
          ),
          actions: [
            TextButton(
              onPressed: () {
                Navigator.of(dialogContext).pop(false);
              },
              child: const Text('Cancel'),
            ),

            ElevatedButton(
              onPressed: () {
                Navigator.of(dialogContext).pop(true);
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF16A36A),
                foregroundColor: Colors.white,
              ),
              child: const Text('Complete'),
            ),
          ],
        );
      },
    );

    if (!mounted || shouldComplete != true) {
      return;
    }

    // Check whether this follow-up was previously pending.
    final wasPending =
        followUp.status == FollowUpStatus.pending;

    final success = FollowUpDemoData.markCompleted(
      followUp.id,
    );

    if (!mounted) {
      return;
    }

    if (success) {
      // Generate a notification only for a newly completed
      // follow-up. Prevent duplicate completion notifications.
      if (wasPending) {
        NotificationDemoData.addNotification(
          title: 'Follow-up Completed',
          message:
              'Your scheduled follow-up with '
              '${followUp.customerName} has been completed.',
          type: EmployeeNotificationType.followUpCompleted,
          relatedId: followUp.id,
        );
      }

      setState(() {});

      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Follow-up marked as completed.'),
        ),
      );
    }
  }

  // Build dashboard summary card.
  Widget _buildSummaryCard({
    required String title,
    required int count,
    required IconData icon,
    required Color color,
  }) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: const Color(0xFFE4E7EC),
        ),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            icon,
            color: color,
            size: 22,
          ),

          const SizedBox(height: 8),

          Text(
            count.toString(),
            style: const TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.bold,
              color: Color(0xFF101828),
            ),
          ),

          const SizedBox(height: 2),

          Text(
            title,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontSize: 11,
              color: Color(0xFF667085),
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }

  // Build empty state when no records are available.
  Widget _buildEmptyState() {
    final isAllSelected =
        _selectedFilter == FollowUpFilter.all;

    final message = isAllSelected
        ? 'Follow-ups scheduled from Call Disposition '
            'will appear here.'
        : 'There are no '
            '${_selectedFilter.displayName.toLowerCase()} '
            'follow-ups.';

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(
        horizontal: 24,
        vertical: 40,
      ),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: const Color(0xFFE4E7EC),
        ),
      ),
      child: Column(
        children: [
          const Icon(
            Icons.event_available_outlined,
            size: 48,
            color: Color(0xFF98A2B3),
          ),

          const SizedBox(height: 14),

          const Text(
            'No Follow-ups Found',
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.bold,
              color: Color(0xFF344054),
            ),
          ),

          const SizedBox(height: 8),

          Text(
            message,
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontSize: 12,
              color: Color(0xFF667085),
              height: 1.5,
            ),
          ),
        ],
      ),
    );
  }

  // Refresh follow-up records.
  Future<void> _refreshFollowUps() async {
    setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final filteredFollowUps = _getFilteredFollowUps();

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'Follow-ups',
          style: TextStyle(
            fontWeight: FontWeight.bold,
            color: Color(0xFF2457C5),
          ),
        ),
      ),

      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: _refreshFollowUps,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(20),
            children: [
              // Screen description.
              const Text(
                'Manage your customer callbacks and '
                'scheduled activities.',
                style: TextStyle(
                  fontSize: 13,
                  color: Color(0xFF667085),
                ),
              ),

              const SizedBox(height: 22),

              // Summary heading.
              const Text(
                'Follow-up Overview',
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF101828),
                ),
              ),

              const SizedBox(height: 14),

              // Follow-up summary cards.
              GridView(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                gridDelegate:
                    const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2,
                  crossAxisSpacing: 12,
                  mainAxisSpacing: 12,
                  mainAxisExtent: 132,
                ),
                children: [
                  _buildSummaryCard(
                    title: 'Pending',
                    count: _pendingCount,
                    icon: Icons.pending_actions_outlined,
                    color: const Color(0xFF2457C5),
                  ),

                  _buildSummaryCard(
                    title: 'Today',
                    count: _todayCount,
                    icon: Icons.today_outlined,
                    color: const Color(0xFFD97706),
                  ),

                  _buildSummaryCard(
                    title: 'Overdue',
                    count: _overdueCount,
                    icon: Icons.warning_amber_rounded,
                    color: const Color(0xFFDC2626),
                  ),

                  _buildSummaryCard(
                    title: 'Completed',
                    count: _completedCount,
                    icon: Icons.check_circle_outline,
                    color: const Color(0xFF16A36A),
                  ),
                ],
              ),

              const SizedBox(height: 26),

              // Follow-up list heading.
              const Text(
                'Customer Follow-ups',
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF101828),
                ),
              ),

              const SizedBox(height: 14),

              // Follow-up filters.
              FollowUpFilterWidget(
                selectedFilter: _selectedFilter,
                onFilterChanged: _onFilterChanged,
              ),

              const SizedBox(height: 18),

              // Follow-up records.
              if (filteredFollowUps.isEmpty)
                _buildEmptyState()
              else
                ...filteredFollowUps.map(
                  (followUp) {
                    return Padding(
                      padding: const EdgeInsets.only(
                        bottom: 14,
                      ),
                      child: FollowUpCard(
                        followUp: followUp,
                        onMarkCompleted: () {
                          _markCompleted(followUp);
                        },
                      ),
                    );
                  },
                ),

              const SizedBox(height: 20),
            ],
          ),
        ),
      ),
    );
  }
}
