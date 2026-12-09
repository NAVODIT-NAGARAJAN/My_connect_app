
import 'package:material_ui/material_ui.dart';

import '../models/call_session_model.dart';
import '../models/call_disposition_model.dart';

class CallDispositionScreen extends StatefulWidget {
  final CallSessionModel session;

  const CallDispositionScreen({
    super.key,
    required this.session,
  });

  @override
  State<CallDispositionScreen> createState() =>
      _CallDispositionScreenState();
}

class _CallDispositionScreenState
    extends State<CallDispositionScreen> {
  final TextEditingController _notesController =
      TextEditingController();

  CallDisposition? _selectedOutcome;

  DateTime? _followUpDate;
  TimeOfDay? _followUpTime;

  String? _validationMessage;

  @override
  void dispose() {
    _notesController.dispose();
    super.dispose();
  }

  // Select call disposition.
  void _selectOutcome(CallDisposition outcome) {
    setState(() {
      _selectedOutcome = outcome;
      _validationMessage = null;

      // Clear follow-up information when the selected
      // outcome does not allow follow-up scheduling.
      if (!outcome.allowsFollowUp) {
        _followUpDate = null;
        _followUpTime = null;
      }
    });
  }

  // Select follow-up date.
  Future<void> _selectFollowUpDate() async {
    final now = DateTime.now();

    final selectedDate = await showDatePicker(
      context: context,
      initialDate: _followUpDate ?? now,
      firstDate: DateTime(now.year, now.month, now.day),
      lastDate: DateTime(now.year + 5),
    );

    if (!mounted || selectedDate == null) {
      return;
    }

    setState(() {
      _followUpDate = selectedDate;
      _validationMessage = null;
    });
  }

  // Select follow-up time.
  Future<void> _selectFollowUpTime() async {
    final selectedTime = await showTimePicker(
      context: context,
      initialTime: _followUpTime ?? TimeOfDay.now(),
    );

    if (!mounted || selectedTime == null) {
      return;
    }

    setState(() {
      _followUpTime = selectedTime;
      _validationMessage = null;
    });
  }

  // Format call duration.
  String _formatDuration(Duration duration) {
    final minutes = duration.inMinutes;
    final seconds = duration.inSeconds.remainder(60);

    return '${minutes.toString().padLeft(2, '0')}:'
        '${seconds.toString().padLeft(2, '0')}';
  }

  // Save call disposition.
  void _saveDisposition() {
    final outcome = _selectedOutcome;

    if (outcome == null) {
      setState(() {
        _validationMessage =
            'Please select a call outcome.';
      });
      return;
    }

    final hasFollowUpDate = _followUpDate != null;
    final hasFollowUpTime = _followUpTime != null;

    // Both date and time must be selected together.
    if (hasFollowUpDate != hasFollowUpTime) {
      setState(() {
        _validationMessage =
            'Please select both follow-up date and time.';
      });
      return;
    }

    // Some outcomes require a follow-up.
    if (outcome.requiresFollowUp &&
        (!hasFollowUpDate || !hasFollowUpTime)) {
      setState(() {
        _validationMessage =
            'Please schedule the required follow-up.';
      });
      return;
    }

    DateTime? nextFollowUpAt;

    if (hasFollowUpDate && hasFollowUpTime) {
      nextFollowUpAt = DateTime(
        _followUpDate!.year,
        _followUpDate!.month,
        _followUpDate!.day,
        _followUpTime!.hour,
        _followUpTime!.minute,
      );

      if (nextFollowUpAt.isBefore(DateTime.now())) {
        setState(() {
          _validationMessage =
              'Follow-up date and time cannot be in the past.';
        });
        return;
      }
    }

    final disposition = CallDispositionModel(
      id: 'DISP-${DateTime.now().microsecondsSinceEpoch}',
      callId: widget.session.id,
      leadId: widget.session.leadId,
      outcome: outcome,
      notes: _notesController.text.trim().isEmpty
          ? null
          : _notesController.text.trim(),
      nextFollowUpAt: nextFollowUpAt,
      createdAt: DateTime.now(),
    );

    // Return the completed disposition to CallingScreen.
    Navigator.of(context).pop(disposition);
  }

  // Build individual disposition option.
  Widget _buildOutcomeOption(CallDisposition outcome) {
    final isSelected = _selectedOutcome == outcome;

    return ChoiceChip(
      label: Text(outcome.displayName),
      selected: isSelected,
      onSelected: (selected) {
        if (selected) {
          _selectOutcome(outcome);
        }
      },
      selectedColor: const Color(0xFFEFF6FF),
      checkmarkColor: const Color(0xFF2457C5),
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
    );
  }

  // Build date/time selection button.
  Widget _buildFollowUpButton({
    required String label,
    required String value,
    required IconData icon,
    required VoidCallback onPressed,
  }) {
    return OutlinedButton(
      onPressed: onPressed,
      style: OutlinedButton.styleFrom(
        foregroundColor: const Color(0xFF344054),
        padding: const EdgeInsets.symmetric(
          horizontal: 12,
          vertical: 14,
        ),
        side: const BorderSide(
          color: Color(0xFFE4E7EC),
        ),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
        ),
      ),
      child: Row(
        children: [
          Icon(
            icon,
            size: 19,
            color: const Color(0xFF2457C5),
          ),

          const SizedBox(width: 8),

          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: const TextStyle(
                    fontSize: 10,
                    color: Color(0xFF667085),
                  ),
                ),

                const SizedBox(height: 4),

                Text(
                  value,
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final customerName =
        widget.session.customerName ?? 'Unknown caller';

    final dateText = _followUpDate != null
        ? MaterialLocalizations.of(context)
            .formatMediumDate(_followUpDate!)
        : 'Select date';

    final timeText = _followUpTime != null
        ? _followUpTime!.format(context)
        : 'Select time';

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'Call Disposition',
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
              // Customer information.
              Container(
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
                  children: [
                    CircleAvatar(
                      radius: 30,
                      backgroundColor:
                          const Color(0xFFEFF6FF),
                      child: const Icon(
                        Icons.person_outline,
                        size: 34,
                        color: Color(0xFF2457C5),
                      ),
                    ),

                    const SizedBox(height: 12),

                    Text(
                      customerName,
                      style: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                        color: Color(0xFF101828),
                      ),
                    ),

                    const SizedBox(height: 5),

                    Text(
                      widget.session.phoneNumber,
                      style: const TextStyle(
                        fontSize: 13,
                        color: Color(0xFF667085),
                      ),
                    ),

                    const SizedBox(height: 10),

                    Text(
                      'Call Duration: '
                      '${_formatDuration(widget.session.duration)}',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: Color(0xFF16A36A),
                      ),
                    ),

                    const SizedBox(height: 5),

                    Text(
                      'Call ID: ${widget.session.id}',
                      style: const TextStyle(
                        fontSize: 10,
                        color: Color(0xFF98A2B3),
                      ),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 24),

              // Call outcome selection.
              const Text(
                'Select Call Outcome *',
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF101828),
                ),
              ),

              const SizedBox(height: 12),

              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: CallDisposition.values
                    .map(_buildOutcomeOption)
                    .toList(),
              ),

              // Conditional follow-up section.
              if (_selectedOutcome != null &&
                  _selectedOutcome!.allowsFollowUp) ...[
                const SizedBox(height: 24),

                Text(
                  _selectedOutcome!.requiresFollowUp
                      ? 'Schedule Follow-up *'
                      : 'Schedule Follow-up (Optional)',
                  style: const TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.bold,
                    color: Color(0xFF101828),
                  ),
                ),

                const SizedBox(height: 12),

                Row(
                  children: [
                    Expanded(
                      child: _buildFollowUpButton(
                        label: 'Follow-up Date',
                        value: dateText,
                        icon: Icons.calendar_today_outlined,
                        onPressed: _selectFollowUpDate,
                      ),
                    ),

                    const SizedBox(width: 10),

                    Expanded(
                      child: _buildFollowUpButton(
                        label: 'Follow-up Time',
                        value: timeText,
                        icon: Icons.access_time,
                        onPressed: _selectFollowUpTime,
                      ),
                    ),
                  ],
                ),
              ],

              const SizedBox(height: 24),

              // Notes section.
              const Text(
                'Call Notes',
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF101828),
                ),
              ),

              const SizedBox(height: 10),

              TextField(
                controller: _notesController,
                maxLines: 4,
                maxLength: 500,
                textCapitalization:
                    TextCapitalization.sentences,
                decoration: InputDecoration(
                  hintText:
                      'Enter customer feedback or call notes...',
                  alignLabelWithHint: true,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                  enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: const BorderSide(
                      color: Color(0xFFE4E7EC),
                    ),
                  ),
                ),
              ),

              // Validation message.
              if (_validationMessage != null) ...[
                const SizedBox(height: 8),

                Text(
                  _validationMessage!,
                  style: const TextStyle(
                    fontSize: 12,
                    color: Color(0xFFDC2626),
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],

              const SizedBox(height: 20),

              // Save disposition button.
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: _saveDisposition,
                  icon: const Icon(Icons.save_outlined),
                  label: const Text('Save Disposition'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor:
                        const Color(0xFF2457C5),
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(
                      vertical: 16,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ),
              ),

              const SizedBox(height: 12),

              // Cancel button.
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: () {
                    Navigator.of(context).pop();
                  },
                  style: OutlinedButton.styleFrom(
                    foregroundColor:
                        const Color(0xFF344054),
                    padding: const EdgeInsets.symmetric(
                      vertical: 14,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  child: const Text('Cancel'),
                ),
              ),

              const SizedBox(height: 20),
            ],
          ),
        ),
      ),
    );
  }
}
