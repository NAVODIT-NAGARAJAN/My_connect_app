
import 'package:material_ui/material_ui.dart';

class QuickActions extends StatelessWidget {
  final VoidCallback onLeadsTap;
  final VoidCallback onCallingTap;
  final VoidCallback onFollowUpsTap;
  final VoidCallback onCallHistoryTap;

  const QuickActions({
    super.key,
    required this.onLeadsTap,
    required this.onCallingTap,
    required this.onFollowUpsTap,
    required this.onCallHistoryTap,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Quick Actions',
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
          childAspectRatio: 1.65,

          children: [
            _QuickActionTile(
              title: 'Leads',
              subtitle: 'View assigned leads',
              icon: Icons.people_alt_outlined,
              color: const Color(0xFF2457C5),
              onTap: onLeadsTap,
            ),

            _QuickActionTile(
              title: 'Calling',
              subtitle: 'Start calling',
              icon: Icons.phone_outlined,
              color: const Color(0xFF16A36A),
              onTap: onCallingTap,
            ),

            _QuickActionTile(
              title: 'Follow-ups',
              subtitle: 'Manage activities',
              icon: Icons.calendar_month_outlined,
              color: const Color(0xFFD97706),
              onTap: onFollowUpsTap,
            ),

            _QuickActionTile(
              title: 'Call History',
              subtitle: 'Previous calls',
              icon: Icons.history_rounded,
              color: const Color(0xFF9333EA),
              onTap: onCallHistoryTap,
            ),
          ],
        ),
      ],
    );
  }
}

class _QuickActionTile extends StatelessWidget {
  final String title;
  final String subtitle;
  final IconData icon;
  final Color color;
  final VoidCallback onTap;

  const _QuickActionTile({
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(16),

      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),

        child: Container(
          padding: const EdgeInsets.all(12),

          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: const Color(0xFFE4E7EC),
            ),
          ),

          child: Row(
            children: [
              Icon(
                icon,
                color: color,
                size: 25,
              ),

              const SizedBox(width: 9),

              Expanded(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,

                  children: [
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.bold,
                      ),
                    ),

                    const SizedBox(height: 4),

                    Text(
                      subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 10,
                        color: Color(0xFF667085),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
