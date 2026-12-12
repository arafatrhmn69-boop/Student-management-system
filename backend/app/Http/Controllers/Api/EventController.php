<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Services\ActivityLogger;
use App\Services\DashboardService;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class EventController extends Controller
{
    public function __construct(
        private DashboardService $dashboardService,
        private ActivityLogger $activityLogger,
    ) {
    }

    public function index(Request $request)
    {
        $validated = $request->validate([
            'upcoming' => ['nullable', 'string', Rule::in(['true', 'false', '1', '0'])],
        ]);

        $upcoming = $validated['upcoming'] ?? null;
        $today = now()->toDateString();

        $query = Event::query()->orderBy('event_date');
        // Match Next behavior: presence of the param enables the upcoming filter.
        if ($upcoming !== null && $upcoming !== '') {
            $query->where('event_date', '>=', $today);
        }

        $rows = $query->get();

        return response()->json([
            'data' => $rows->map(fn ($row) => $this->dashboardService->serializeEvent($row))->values()->all(),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $this->validateEvent($request);

        try {
            $event = Event::create([
                'title' => trim((string) $validated['title']),
                'description' => (string) ($validated['description'] ?? ''),
                'event_date' => $validated['eventDate'],
                'start_time' => $validated['startTime'] ?? '09:00',
                'end_time' => $validated['endTime'] ?? '10:00',
                'location' => (string) ($validated['location'] ?? 'Location TBA'),
                'category' => (string) ($validated['category'] ?? 'Academic'),
                'color' => (string) ($validated['color'] ?? 'violet'),
            ]);
        } catch (QueryException $e) {
            return response()->json(['error' => 'Unable to create event.'], 500);
        }

        $this->activityLogger->log('event', 'New event published', "{$event->title} was added to the school calendar.");

        return response()->json($this->dashboardService->serializeEvent($event), 201);
    }

    public function update(Request $request, string $id)
    {
        $eventId = $this->parseId($id);
        if (! $eventId) {
            return response()->json(['error' => 'Event not found.'], 404);
        }

        $validated = $this->validateEvent($request, true);
        if (empty($validated)) {
            return response()->json(['error' => 'Provide at least one event field to update.'], 422);
        }

        $event = Event::find($eventId);
        if (! $event) {
            return response()->json(['error' => 'Event not found.'], 404);
        }

        $startTime = $validated['startTime'] ?? $event->start_time;
        $endTime = $validated['endTime'] ?? $event->end_time;
        if ($startTime >= $endTime) {
            return response()->json(['error' => 'End time must be after start time.'], 400);
        }

        $map = [
            'title' => 'title',
            'description' => 'description',
            'eventDate' => 'event_date',
            'startTime' => 'start_time',
            'endTime' => 'end_time',
            'location' => 'location',
            'category' => 'category',
            'color' => 'color',
        ];

        $updates = [];
        foreach ($map as $input => $column) {
            if (array_key_exists($input, $validated)) {
                $updates[$column] = $input === 'title' ? trim((string) $validated[$input]) : $validated[$input];
            }
        }

        try {
            $event->fill($updates);
            $event->save();
        } catch (\Throwable $e) {
            return response()->json(['error' => 'Unable to update event.'], 500);
        }

        $this->activityLogger->log('event', 'Event updated', "{$event->title} details were updated.");

        return response()->json($this->dashboardService->serializeEvent($event));
    }

    public function destroy(Request $request, string $id)
    {
        $eventId = $this->parseId($id);
        if (! $eventId) {
            return response()->json(['error' => 'Event not found.'], 404);
        }

        $event = Event::find($eventId);
        if (! $event) {
            return response()->json(['error' => 'Event not found.'], 404);
        }

        $title = $event->title;
        $event->delete();

        $this->activityLogger->log('event', 'Event removed', "{$title} was removed from the calendar.");

        return response()->json(['success' => true]);
    }

    private function validateEvent(Request $request, bool $partial = false): array
    {
        $required = $partial ? 'sometimes' : 'required';
        $optional = $partial ? 'sometimes' : 'nullable';

        $validated = $request->validate([
            'title' => [$required, 'string', 'max:160'],
            'description' => [$optional, 'nullable', 'string', 'max:10000'],
            'eventDate' => [$required, 'string', 'regex:/^\d{4}-\d{2}-\d{2}$/'],
            'startTime' => [$optional, 'nullable', 'string', 'regex:/^([01]\d|2[0-3]):[0-5]\d$/'],
            'endTime' => [$optional, 'nullable', 'string', 'regex:/^([01]\d|2[0-3]):[0-5]\d$/'],
            'location' => [$optional, 'nullable', 'string', 'max:120'],
            'category' => [$optional, 'nullable', 'string', 'max:40'],
            'color' => [$optional, 'nullable', 'string', Rule::in(['violet', 'blue', 'green', 'amber', 'rose', 'cyan'])],
        ]);

        $start = $validated['startTime'] ?? null;
        $end = $validated['endTime'] ?? null;
        if ($start && $end && $start >= $end) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'endTime' => ['End time must be after start time.'],
            ]);
        }

        return $validated;
    }

    private function parseId(string $id): ?int
    {
        if (! preg_match('/^[1-9]\d{0,9}$/', $id)) {
            return null;
        }
        $value = (int) $id;
        return $value > 0 ? $value : null;
    }
}
