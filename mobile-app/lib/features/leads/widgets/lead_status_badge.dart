
import 'package:material_ui/material_ui.dart';

class LeadStatusBadge extends StatelessWidget {
  final String status;

  const LeadStatusBadge({
    super.key,
    required this.status,
  });

  Color get _backgroundColor {
    switch (status.toLowerCase()) {
      case 'new':
        return const Color(0xFFEFF6FF);

      case 'contacted':
        return const Color(0xFFFFF7ED);

      case 'interested':
        return const Color(0xFFECFDF3);

      case 'follow-up':
        return const Color(0xFFF5F3FF);

      default:
        return const Color(0xFFF2F4F7);
    }
  }

  Color get _textColor {
    switch (status.toLowerCase()) {
      case 'new':
        return const Color(0xFF2457C5);

      case 'contacted':
        return const Color(0xFFD97706);

      case 'interested':
        return const Color(0xFF16A36A);

      case 'follow-up':
        return const Color(0xFF9333EA);

      default:
        return const Color(0xFF667085);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: 10,
        vertical: 6,
      ),

      decoration: BoxDecoration(
        color: _backgroundColor,
        borderRadius: BorderRadius.circular(20),
      ),

      child: Text(
        status,
        style: TextStyle(
          color: _textColor,
          fontSize: 11,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}
