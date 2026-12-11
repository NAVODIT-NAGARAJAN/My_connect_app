import 'package:material_ui/material_ui.dart';

import '../data/follow_up_repository.dart';
import '../models/follow_up_model.dart';
import '../widgets/follow_up_card.dart';
import '../widgets/follow_up_filter.dart';

class FollowUpsScreen extends StatefulWidget {
  final FollowUpRepository? repository;

  const FollowUpsScreen({
    super.key,
    this.repository,
  });

  @override
  State<FollowUpsScreen> createState() => _FollowUpsScreenState();
}

class _FollowUpsScreenState extends State<FollowUpsScreen> {
  late final FollowUpRepository _repository;
  FollowUpFilter _selectedFilter = FollowUpFilter.all;
  FollowUpPage? _page;
  String? _errorMessage;
  bool _isLoading = true;
  bool _isUpdating = false;

  @override
  void initState() {
    super.initState();
    _repository = widget.repository ?? FollowUpRepository();
    _loadFollowUps();
  }

  Future<void> _loadFollowUps() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });
    try {
      final page = await _repository.fetchFollowUps(
        status: _apiFilter(_selectedFilter),
      );
      if (mounted) setState(() => _page = page);
    } on FormatException {
      if (mounted) setState(() => _errorMessage = 'The server returned invalid follow-up data.');
    } catch (error) {
      if (mounted) setState(() => _errorMessage = error.toString());
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _markCompleted(FollowUpModel followUp) async {
    final outcomeController = TextEditingController();
    final outcome = await showDialog<String>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Complete Follow-up?'),
        content: TextField(
          controller: outcomeController,
          autofocus: true,
          decoration: const InputDecoration(hintText: 'Outcome is required'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(dialogContext), child: const Text('Cancel')),
          ElevatedButton(
            onPressed: () {
              final value = outcomeController.text.trim();
              if (value.isNotEmpty) Navigator.pop(dialogContext, value);
            },
            child: const Text('Complete'),
          ),
        ],
      ),
    );
    outcomeController.dispose();
    if (!mounted || outcome == null || _isUpdating) return;

    setState(() => _isUpdating = true);
    try {
      await _repository.completeFollowUp(followUp.id, outcome: outcome);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Follow-up marked as completed.')));
        await _loadFollowUps();
      }
    } catch (error) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    } finally {
      if (mounted) setState(() => _isUpdating = false);
    }
  }

  List<FollowUpModel> get _items {
    final items = _page?.followUps ?? const <FollowUpModel>[];
    switch (_selectedFilter) {
      case FollowUpFilter.all:
        return items;
      case FollowUpFilter.today:
        return items.where((item) => item.isToday && !item.isCompleted).toList();
      case FollowUpFilter.upcoming:
        return items.where((item) => item.isUpcoming).toList();
      case FollowUpFilter.overdue:
        return items.where((item) => item.isOverdue).toList();
      case FollowUpFilter.completed:
        return items.where((item) => item.isCompleted).toList();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Follow-ups', style: TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF2457C5))),
        actions: [IconButton(onPressed: _loadFollowUps, icon: const Icon(Icons.refresh))],
      ),
      body: SafeArea(
        child: RefreshIndicator(onRefresh: _loadFollowUps, child: _buildBody()),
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
          const Text('Follow-ups unavailable', textAlign: TextAlign.center, style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
          const SizedBox(height: 8),
          Text(_errorMessage!, textAlign: TextAlign.center),
          const SizedBox(height: 20),
          ElevatedButton(onPressed: _loadFollowUps, child: const Text('Retry')),
        ],
      );
    }

    final items = _items;
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(20),
      children: [
        const Text('Manage your customer callbacks and scheduled activities.', style: TextStyle(fontSize: 13, color: Color(0xFF667085))),
        const SizedBox(height: 22),
        FollowUpFilterWidget(
          selectedFilter: _selectedFilter,
          onFilterChanged: (filter) {
            setState(() => _selectedFilter = filter);
            _loadFollowUps();
          },
        ),
        const SizedBox(height: 20),
        if (items.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 80),
            child: Column(children: [Icon(Icons.event_available_outlined, size: 48, color: Color(0xFF98A2B3)), SizedBox(height: 14), Text('No Follow-ups Found')]),
          )
        else
          ...items.map((followUp) => Padding(
                padding: const EdgeInsets.only(bottom: 14),
                child: FollowUpCard(
                  followUp: followUp,
                  onMarkCompleted: followUp.isCompleted ? null : () => _markCompleted(followUp),
                ),
              )),
      ],
    );
  }

  String? _apiFilter(FollowUpFilter filter) {
    return filter == FollowUpFilter.completed ? 'completed' : null;
  }
}
