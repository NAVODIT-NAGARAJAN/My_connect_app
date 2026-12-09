
import 'package:material_ui/material_ui.dart';

import '../models/lead_model.dart';
import '../widgets/lead_status_badge.dart';
import '../../calling/screens/calling_screen.dart';

class LeadDetailsScreen extends StatelessWidget {
  final LeadModel lead;

  const LeadDetailsScreen({
    super.key,
    required this.lead,
  });

  Widget _buildSection({
    required String title,
    required List<Widget> children,
  }) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: const Color(0xFFE4E7EC),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.bold,
              color: Color(0xFF101828),
            ),
          ),

          const SizedBox(height: 16),

          ...children,
        ],
      ),
    );
  }

  Widget _buildDetailRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 110,
            child: Text(
              label,
              style: const TextStyle(
                fontSize: 12,
                color: Color(0xFF667085),
              ),
            ),
          ),

          Expanded(
            child: Text(
              value,
              style: const TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: Color(0xFF344054),
              ),
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final followUpDate = lead.nextFollowUpAt != null
        ? MaterialLocalizations.of(context)
            .formatMediumDate(lead.nextFollowUpAt!)
        : 'Not scheduled';

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'Lead Details',
          style: TextStyle(
            fontWeight: FontWeight.bold,
            color: Color(0xFF2457C5),
          ),
        ),
      ),

      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),

          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Customer profile
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(18),

                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: const Color(0xFFE4E7EC),
                  ),
                ),

                child: Column(
                  children: [
                    CircleAvatar(
                      radius: 32,
                      backgroundColor:
                          const Color(0xFFEFF6FF),
                      child: const Icon(
                        Icons.person_outline,
                        size: 35,
                        color: Color(0xFF2457C5),
                      ),
                    ),

                    const SizedBox(height: 12),

                    Text(
                      lead.customerName,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 19,
                        fontWeight: FontWeight.bold,
                        color: Color(0xFF101828),
                      ),
                    ),

                    const SizedBox(height: 6),

                    Text(
                      lead.id,
                      style: const TextStyle(
                        fontSize: 12,
                        color: Color(0xFF667085),
                      ),
                    ),

                    const SizedBox(height: 12),

                    LeadStatusBadge(
                      status: lead.status,
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 20),

              // Contact information
              _buildSection(
                title: 'Contact Information',
                children: [
                  _buildDetailRow(
                    'Phone Number',
                    lead.phoneNumber,
                  ),

                  _buildDetailRow(
                    'Email Address',
                    lead.email ?? 'Not provided',
                  ),
                ],
              ),


              // Call customer action
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: () {
                    Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (context) {
                          return CallingScreen(
                            lead: lead,
                          );
                        },
                      ),
                    );
                  },
                  icon: const Icon(Icons.call),
                  label: const Text('Call Customer'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF16A36A),
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(
                      vertical: 15,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ),
              ),

              const SizedBox(height: 16),


              const SizedBox(height: 16),

              // Company information
              _buildSection(
                title: 'Company Information',
                children: [
                  _buildDetailRow(
                    'Company',
                    lead.companyName ?? 'Not provided',
                  ),
                ],
              ),

              const SizedBox(height: 16),

              // Lead information
              _buildSection(
                title: 'Lead Information',
                children: [
                  _buildDetailRow(
                    'Lead ID',
                    lead.id,
                  ),

                  _buildDetailRow(
                    'Source',
                    lead.source ?? 'Not provided',
                  ),

                  _buildDetailRow(
                    'Status',
                    lead.status,
                  ),

                  _buildDetailRow(
                    'Next Follow-up',
                    followUpDate,
                  ),
                ],
              ),

              const SizedBox(height: 16),

              // Customer notes
              _buildSection(
                title: 'Notes',
                children: [
                  Text(
                    lead.notes?.isNotEmpty == true
                        ? lead.notes!
                        : 'No notes available.',
                    style: const TextStyle(
                      fontSize: 13,
                      color: Color(0xFF344054),
                      height: 1.5,
                    ),
                  ),
                ],
              ),

              const SizedBox(height: 20),
            ],
          ),
        ),
      ),
    );
  }
}
