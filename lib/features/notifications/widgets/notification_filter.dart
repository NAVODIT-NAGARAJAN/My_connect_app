
import 'package:material_ui/material_ui.dart';

enum NotificationFilterType {
  all,
  unread,
  read,
}

class NotificationFilter extends StatelessWidget {
  final NotificationFilterType selectedFilter;
  final ValueChanged<NotificationFilterType> onFilterChanged;

  const NotificationFilter({
    super.key,
    required this.selectedFilter,
    required this.onFilterChanged,
  });

  String _getLabel(NotificationFilterType filter) {
    switch (filter) {
      case NotificationFilterType.all:
        return 'All';

      case NotificationFilterType.unread:
        return 'Unread';

      case NotificationFilterType.read:
        return 'Read';
    }
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: NotificationFilterType.values.map((filter) {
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
