
import '../models/lead_model.dart';

class LeadDemoData {
  static final List<LeadModel> leads = List.unmodifiable([
    LeadModel(
      id: 'LEAD001',
      customerName: 'Arun Kumar',
      phoneNumber: '0000000001',
      email: 'arun@example.com',
      companyName: 'ABC Technologies',
      status: 'New',
      source: 'Website',
      notes: 'Requested product information.',
    ),

    LeadModel(
      id: 'LEAD002',
      customerName: 'Priya Sharma',
      phoneNumber: '0000000002',
      email: 'priya@example.com',
      companyName: 'XYZ Solutions',
      status: 'Contacted',
      source: 'Referral',
      notes: 'Initial conversation completed.',
    ),

    LeadModel(
      id: 'LEAD003',
      customerName: 'Karthik Raj',
      phoneNumber: '0000000003',
      email: 'karthik@example.com',
      companyName: 'Tech Innovations',
      status: 'Interested',
      source: 'Advertisement',
      notes: 'Interested in learning more.',
    ),

    LeadModel(
      id: 'LEAD004',
      customerName: 'Divya Kumar',
      phoneNumber: '0000000004',
      email: 'divya@example.com',
      companyName: 'Demo Enterprises',
      status: 'Follow-up',
      source: 'Website',
      notes: 'Requested a follow-up discussion.',
      nextFollowUpAt: DateTime.now().add(
        const Duration(days: 1),
      ),
    ),
  ]);
}

