import 'package:material_ui/material_ui.dart';

import '../data/lead_repository.dart';
import '../models/lead_model.dart';
import '../widgets/lead_card.dart';
import 'lead_details_screen.dart';

class LeadListScreen extends StatefulWidget {
  final LeadRepository? repository;

  const LeadListScreen({
    super.key,
    this.repository,
  });

  @override
  State<LeadListScreen> createState() => _LeadListScreenState();
}

class _LeadListScreenState extends State<LeadListScreen> {
  final TextEditingController _searchController = TextEditingController();
  late final LeadRepository _repository;

  LeadPage? _page;
  String _selectedStatus = 'All';
  String? _errorMessage;
  bool _isLoading = true;
  bool _isLoadingMore = false;

  static const _statuses = [
    'All',
    'New',
    'Contacted',
    'Qualified',
    'Proposal',
    'Won',
    'Lost',
  ];

  @override
  void initState() {
    super.initState();
    _repository = widget.repository ?? LeadRepository();
    _loadLeads();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _loadLeads({int page = 1}) async {
    if (page == 1) {
      setState(() {
        _isLoading = true;
        _errorMessage = null;
      });
    } else {
      setState(() => _isLoadingMore = true);
    }

    try {
      final result = await _repository.fetchLeads(
        page: page,
        search: _searchController.text,
        status: _selectedStatus == 'All' ? null : _selectedStatus,
      );
      if (!mounted) return;
      setState(() {
        _page = page == 1
            ? result
            : LeadPage(
                leads: [...?_page?.leads, ...result.leads],
                page: result.page,
                limit: result.limit,
                total: result.total,
                pages: result.pages,
              );
      });
    } on FormatException {
      if (mounted) setState(() => _errorMessage = 'The server returned invalid lead data.');
    } catch (error) {
      if (mounted) setState(() => _errorMessage = error.toString());
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
          _isLoadingMore = false;
        });
      }
    }
  }

  Future<void> _openLead(LeadModel lead) async {
    await Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => LeadDetailsScreen(lead: lead)),
    );
    if (mounted) await _loadLeads();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'Assigned Leads',
          style: TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF2457C5)),
        ),
        actions: [
          IconButton(onPressed: _loadLeads, icon: const Icon(Icons.refresh)),
        ],
      ),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: _loadLeads,
          child: _buildBody(),
        ),
      ),
    );
  }

  Widget _buildBody() {
    if (_isLoading && _page == null) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: [SizedBox(height: 260), Center(child: CircularProgressIndicator())],
      );
    }

    if (_errorMessage != null && _page == null) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(24),
        children: [
          const SizedBox(height: 160),
          const Icon(Icons.cloud_off, size: 52, color: Color(0xFF98A2B3)),
          const SizedBox(height: 16),
          const Text('Leads unavailable', textAlign: TextAlign.center, style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
          const SizedBox(height: 8),
          Text(_errorMessage!, textAlign: TextAlign.center),
          const SizedBox(height: 20),
          ElevatedButton(onPressed: _loadLeads, child: const Text('Retry')),
        ],
      );
    }

    final leads = _page?.leads ?? const <LeadModel>[];
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(20),
      children: [
        const Text('Manage your assigned leads', style: TextStyle(fontSize: 14, color: Color(0xFF667085))),
        const SizedBox(height: 20),
        TextField(
          controller: _searchController,
          onSubmitted: (_) => _loadLeads(),
          decoration: InputDecoration(
            hintText: 'Search title or lead ID',
            prefixIcon: const Icon(Icons.search, color: Color(0xFF667085)),
            suffixIcon: IconButton(onPressed: _loadLeads, icon: const Icon(Icons.arrow_forward)),
            filled: true,
            fillColor: Colors.white,
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: Color(0xFFE4E7EC))),
          ),
        ),
        const SizedBox(height: 20),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: _statuses.map((status) {
              final selected = _selectedStatus == status;
              return Padding(
                padding: const EdgeInsets.only(right: 8),
                child: ChoiceChip(
                  label: Text(status),
                  selected: selected,
                  onSelected: (value) {
                    if (!value) return;
                    setState(() => _selectedStatus = status);
                    _loadLeads();
                  },
                ),
              );
            }).toList(),
          ),
        ),
        const SizedBox(height: 20),
        Text('${_page?.total ?? leads.length} leads found', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: Color(0xFF344054))),
        const SizedBox(height: 12),
        if (leads.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 80),
            child: Column(
              children: [
                Icon(Icons.search_off, size: 48, color: Color(0xFF98A2B3)),
                SizedBox(height: 12),
                Text('No leads found', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
              ],
            ),
          )
        else
          ...leads.map((lead) => Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: LeadCard(lead: lead, onTap: () => _openLead(lead)),
              )),
        if (_page?.hasNextPage == true)
          OutlinedButton(
            onPressed: _isLoadingMore ? null : () => _loadLeads(page: (_page?.page ?? 0) + 1),
            child: _isLoadingMore ? const CircularProgressIndicator() : const Text('Load more'),
          ),
      ],
    );
  }
}
