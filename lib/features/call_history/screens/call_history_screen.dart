
import 'package:material_ui/material_ui.dart';

import '../../../features/dashboard/data/dashboard_demo_data.dart';
import '../../calling/models/call_session_model.dart';
import '../data/call_history_demo_data.dart';
import '../widgets/call_history_card.dart';
import '../widgets/call_history_filter.dart';
import 'call_history_detail_screen.dart';

class CallHistoryScreen extends StatefulWidget {
  const CallHistoryScreen({super.key});

  @override
  State<CallHistoryScreen> createState() =>
      _CallHistoryScreenState();
}

class _CallHistoryScreenState extends State<CallHistoryScreen> {
  CallHistoryFilterType _selectedFilter =
      CallHistoryFilterType.all;

  // Get calls belonging to the logged-in employee's extension.
  List<CallSessionModel> get _employeeCalls {
    final extension = DashboardDemoData.summary.extension;

    return CallHistoryDemoData.getCallsByExtension(
      extension,
    );
  }

  // Filter calls based on the selected category.
  List<CallSessionModel> _getFilteredCalls(
    List<CallSessionModel> calls,
  ) {
    switch (_selectedFilter) {
      case CallHistoryFilterType.all:
        return calls;

      case CallHistoryFilterType.incoming:
        return calls
            .where(
              (call) =>
                  call.direction == CallDirection.incoming,
            )
            .toList();

      case CallHistoryFilterType.outgoing:
        return calls
            .where(
              (call) =>
                  call.direction == CallDirection.outgoing,
            )
            .toList();

      case CallHistoryFilterType.missed:
        return calls
            .where(
              (call) => call.status == CallStatus.missed,
            )
            .toList();

      case CallHistoryFilterType.failed:
        return calls
            .where(
              (call) => call.status == CallStatus.failed,
            )
            .toList();
    }
  }

  // Open individual call details.
  Future<void> _openCallDetails(
    CallSessionModel call,
  ) async {
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (context) {
          return CallHistoryDetailScreen(
            call: call,
          );
        },
      ),
    );

    if (!mounted) return;

    setState(() {});
  }

  // Build summary card.
  Widget _buildSummaryCard({
    required String title,
    required int value,
    required IconData icon,
    required Color color,
  }) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: const Color(0xFFE4E7EC),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            icon,
            color: color,
            size: 23,
          ),

          const SizedBox(height: 10),

          Text(
            value.toString(),
            style: const TextStyle(
              fontSize: 23,
              fontWeight: FontWeight.bold,
              color: Color(0xFF101828),
            ),
          ),

          const SizedBox(height: 3),

          Text(
            title,
            style: const TextStyle(
              fontSize: 11,
              color: Color(0xFF667085),
            ),
          ),
        ],
      ),
    );
  }

  // Build empty state.
  Widget _buildEmptyState({
    required bool hasCalls,
  }) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: 24,
          vertical: 55,
        ),
        child: Column(
          children: [
            Icon(
              hasCalls
                  ? Icons.search_off
                  : Icons.history,
              size: 55,
              color: const Color(0xFF98A2B3),
            ),

            const SizedBox(height: 16),

            Text(
              hasCalls
                  ? 'No matching calls found'
                  : 'No Call History Yet',
              style: const TextStyle(
                fontSize: 17,
                fontWeight: FontWeight.bold,
                color: Color(0xFF344054),
              ),
            ),

            const SizedBox(height: 8),

            Text(
              hasCalls
                  ? 'Try selecting a different filter.'
                  : 'Your completed calls will appear here.',
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 13,
                color: Color(0xFF667085),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final allCalls = _employeeCalls;

    final filteredCalls = _getFilteredCalls(allCalls);

    final answeredCalls = allCalls.where(
      (call) =>
          call.status == CallStatus.ended &&
          call.connectedAt != null,
    ).length;

    final missedCalls = allCalls.where(
      (call) => call.status == CallStatus.missed,
    ).length;

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'Call History',
          style: TextStyle(
            fontWeight: FontWeight.bold,
            color: Color(0xFF2457C5),
          ),
        ),
        actions: [
          IconButton(
            onPressed: () {
              setState(() {});
            },
            icon: const Icon(Icons.refresh),
            tooltip: 'Refresh',
          ),
        ],
      ),

      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Summary heading.
              const Text(
                'Call Overview',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF101828),
                ),
              ),

              const SizedBox(height: 14),

              // Call summary cards.
              Row(
                children: [
                  Expanded(
                    child: _buildSummaryCard(
                      title: 'Total Calls',
                      value: allCalls.length,
                      icon: Icons.history,
                      color: const Color(0xFF2457C5),
                    ),
                  ),

                  const SizedBox(width: 10),

                  Expanded(
                    child: _buildSummaryCard(
                      title: 'Answered',
                      value: answeredCalls,
                      icon: Icons.phone_in_talk_outlined,
                      color: const Color(0xFF16A36A),
                    ),
                  ),

                  const SizedBox(width: 10),

                  Expanded(
                    child: _buildSummaryCard(
                      title: 'Missed',
                      value: missedCalls,
                      icon: Icons.phone_missed_outlined,
                      color: const Color(0xFFDC2626),
                    ),
                  ),
                ],
              ),

              const SizedBox(height: 28),

              // History heading.
              const Text(
                'Recent Calls',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF101828),
                ),
              ),

              const SizedBox(height: 14),

              // Call filters.
              CallHistoryFilter(
                selectedFilter: _selectedFilter,
                onFilterChanged: (filter) {
                  setState(() {
                    _selectedFilter = filter;
                  });
                },
              ),

              const SizedBox(height: 20),

              // Call history records.
              if (filteredCalls.isEmpty)
                _buildEmptyState(
                  hasCalls: allCalls.isNotEmpty,
                )
              else
                ...filteredCalls.map(
                  (call) => CallHistoryCard(
                    call: call,
                    onTap: () {
                      _openCallDetails(call);
                    },
                  ),
                ),

              const SizedBox(height: 20),
            ],
          ),
        ),
      ),
    );
  }
}
