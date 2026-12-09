
import 'package:material_ui/material_ui.dart';

import '../data/lead_demo_data.dart';
import '../models/lead_model.dart';
import '../widgets/lead_card.dart';
import 'lead_details_screen.dart';

class LeadListScreen extends StatefulWidget {
  const LeadListScreen({super.key});

  @override
  State<LeadListScreen> createState() => _LeadListScreenState();
}

class _LeadListScreenState extends State<LeadListScreen> {
  final TextEditingController _searchController =
      TextEditingController();

  String _searchQuery = '';
  String _selectedStatus = 'All';

  final List<String> _statuses = [
    'All',
    'New',
    'Contacted',
    'Interested',
    'Follow-up',
  ];

  List<LeadModel> get _filteredLeads {
    return LeadDemoData.leads.where((lead) {
      final query = _searchQuery.toLowerCase();

      final matchesSearch =
          lead.customerName.toLowerCase().contains(query) ||
          lead.phoneNumber.toLowerCase().contains(query) ||
          lead.id.toLowerCase().contains(query);

      final matchesStatus =
          _selectedStatus == 'All' ||
          lead.status.toLowerCase() ==
              _selectedStatus.toLowerCase();

      return matchesSearch && matchesStatus;
    }).toList();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }



  @override
  Widget build(BuildContext context) {
    final filteredLeads = _filteredLeads;

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'Assigned Leads',
          style: TextStyle(
            fontWeight: FontWeight.bold,
            color: Color(0xFF2457C5),
          ),
        ),
      ),

      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(20),

          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Manage your assigned leads',
                style: TextStyle(
                  fontSize: 14,
                  color: Color(0xFF667085),
                ),
              ),

              const SizedBox(height: 20),

              // Search field
              TextField(
                controller: _searchController,

                onChanged: (value) {
                  setState(() {
                    _searchQuery = value.trim();
                  });
                },

                decoration: InputDecoration(
                  hintText: 'Search name, phone or lead ID',
                  prefixIcon: const Icon(
                    Icons.search,
                    color: Color(0xFF667085),
                  ),

                  filled: true,
                  fillColor: Colors.white,

                  contentPadding:
                      const EdgeInsets.symmetric(vertical: 14),

                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: const BorderSide(
                      color: Color(0xFFE4E7EC),
                    ),
                  ),

                  enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: const BorderSide(
                      color: Color(0xFFE4E7EC),
                    ),
                  ),
                ),
              ),

              const SizedBox(height: 20),

              // Status filters
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,

                child: Row(
                  children: _statuses.map((status) {
                    final isSelected =
                        _selectedStatus == status;

                    return Padding(
                      padding: const EdgeInsets.only(right: 8),

                      child: ChoiceChip(
                        label: Text(status),
                        selected: isSelected,

                        onSelected: (selected) {
                          if (selected) {
                            setState(() {
                              _selectedStatus = status;
                            });
                          }
                        },

                        selectedColor: const Color(0xFF2457C5)
                            .withValues(alpha: 0.12),

                        backgroundColor: Colors.white,

                        labelStyle: TextStyle(
                          color: isSelected
                              ? const Color(0xFF2457C5)
                              : const Color(0xFF667085),
                          fontWeight: FontWeight.w600,
                          fontSize: 12,
                        ),

                        side: BorderSide(
                          color: isSelected
                              ? const Color(0xFF2457C5)
                              : const Color(0xFFE4E7EC),
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ),

              const SizedBox(height: 20),

              // Lead count
              Text(
                '${filteredLeads.length} leads found',
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: Color(0xFF344054),
                ),
              ),

              const SizedBox(height: 12),

              // Lead list
              Expanded(
                child: filteredLeads.isEmpty
                    ? const Center(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(
                              Icons.search_off,
                              size: 48,
                              color: Color(0xFF98A2B3),
                            ),

                            SizedBox(height: 12),

                            Text(
                              'No leads found',
                              style: TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w600,
                                color: Color(0xFF344054),
                              ),
                            ),

                            SizedBox(height: 6),

                            Text(
                              'Try another search or filter.',
                              style: TextStyle(
                                fontSize: 13,
                                color: Color(0xFF667085),
                              ),
                            ),
                          ],
                        ),
                      )

                    : ListView.builder(
                        itemCount: filteredLeads.length,

                        itemBuilder: (context, index) {
                          final lead = filteredLeads[index];

                          return Padding(
                            padding: const EdgeInsets.only(
                              bottom: 12,
                            ),

                            child: LeadCard(
                              lead: lead,

                              onTap: () {
                                Navigator.push(
                                  context,
                                  MaterialPageRoute(
                                    builder: (context) => LeadDetailsScreen(
                                      lead: lead,
                                    ),
                                  ),
                                );
                              },
                            ),
                          );
                        },
                      ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
