
import 'package:material_ui/material_ui.dart';

// Available follow-up filters.
enum FollowUpFilter {
  all,
  today,
  upcoming,
  overdue,
  completed,
}

// Provides readable names for each filter.
extension FollowUpFilterDetails on FollowUpFilter {
  String get displayName {
    switch (this) {
      case FollowUpFilter.all:
        return 'All';

      case FollowUpFilter.today:
        return 'Today';

      case FollowUpFilter.upcoming:
        return 'Upcoming';

      case FollowUpFilter.overdue:
        return 'Overdue';

      case FollowUpFilter.completed:
        return 'Completed';
    }
  }
}

class FollowUpFilterWidget extends StatelessWidget {
  final FollowUpFilter selectedFilter;
  final ValueChanged<FollowUpFilter> onFilterChanged;

  const FollowUpFilterWidget({
    super.key,
    required this.selectedFilter,
    required this.onFilterChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: FollowUpFilter.values.map((filter) {
        final isSelected = selectedFilter == filter;

        return ChoiceChip(
          label: Text(filter.displayName),
          selected: isSelected,

          onSelected: (selected) {
            if (selected) {
              onFilterChanged(filter);
            }
          },

          selectedColor: const Color(0xFFEFF6FF),

          backgroundColor: Colors.white,

          checkmarkColor: const Color(0xFF2457C5),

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
        );
      }).toList(),
    );
  }
}
