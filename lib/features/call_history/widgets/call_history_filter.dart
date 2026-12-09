
import 'package:material_ui/material_ui.dart';

enum CallHistoryFilterType {
  all,
  incoming,
  outgoing,
  missed,
  failed,
}

class CallHistoryFilter extends StatelessWidget {
  final CallHistoryFilterType selectedFilter;
  final ValueChanged<CallHistoryFilterType> onFilterChanged;

  const CallHistoryFilter({
    super.key,
    required this.selectedFilter,
    required this.onFilterChanged,
  });

  String _getLabel(CallHistoryFilterType filter) {
    switch (filter) {
      case CallHistoryFilterType.all:
        return 'All';

      case CallHistoryFilterType.incoming:
        return 'Incoming';

      case CallHistoryFilterType.outgoing:
        return 'Outgoing';

      case CallHistoryFilterType.missed:
        return 'Missed';

      case CallHistoryFilterType.failed:
        return 'Failed';
    }
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: CallHistoryFilterType.values.map((filter) {
          final isSelected = selectedFilter == filter;

          return Padding(
            padding: const EdgeInsets.only(right: 8),
            child: ChoiceChip(
              label: Text(_getLabel(filter)),
              selected: isSelected,
              onSelected: (_) {
                onFilterChanged(filter);
              },
              selectedColor: const Color(0xFFEFF6FF),
              backgroundColor: Colors.white,
              side: BorderSide(
                color: isSelected
                    ? const Color(0xFF2457C5)
                    : const Color(0xFFE4E7EC),
              ),
              labelStyle: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: isSelected
                    ? const Color(0xFF2457C5)
                    : const Color(0xFF344054),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }
}
