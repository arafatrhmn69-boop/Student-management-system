<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Student;
use App\Services\ActivityLogger;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class PaymentController extends Controller
{
    public function __construct(private ActivityLogger $activityLogger)
    {
    }

    public function index(Request $request)
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:120'],
            'status' => ['nullable', 'string', Rule::in(['', 'paid', 'partial', 'pending', 'refunded'])],
        ]);

        $search = trim((string) ($validated['search'] ?? ''));
        $status = (string) ($validated['status'] ?? '');

        $query = Payment::query()
            ->select([
                'payments.id',
                'payments.student_id',
                'payments.amount',
                'payments.method',
                'payments.status',
                'payments.reference',
                'payments.paid_at',
                'payments.description',
                'payments.created_at',
                DB::raw("students.first_name || ' ' || students.last_name as student_name"),
                'students.student_id as student_code',
            ])
            ->join('students', 'payments.student_id', '=', 'students.id');

        if ($search !== '') {
            $like = '%'.$search.'%';
            $query->where(function ($q) use ($like) {
                $q->where('students.first_name', 'ilike', $like)
                  ->orWhere('students.last_name', 'ilike', $like)
                  ->orWhere('payments.reference', 'ilike', $like);
            });
        }

        if ($status !== '') {
            $query->where('payments.status', $status);
        }

        $rows = $query->orderByDesc('payments.paid_at')->limit(100)->get();

        $data = $rows->map(function ($row) {
            return [
                'id' => (int) $row->id,
                'studentId' => (int) $row->student_id,
                'amount' => (int) $row->amount,
                'method' => $row->method,
                'status' => $row->status,
                'reference' => $row->reference,
                'paidAt' => $row->paid_at,
                'description' => $row->description ?? '',
                'createdAt' => $row->created_at?->toISOString(),
                'studentName' => $row->student_name,
                'studentCode' => $row->student_code,
            ];
        })->values()->all();

        return response()->json(['data' => $data]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'studentId' => ['required', 'integer', 'min:1'],
            'amount' => ['required', 'integer', 'min:1', 'max:2000000000'],
            'method' => ['required', 'string', Rule::in(['Credit Card', 'Bank Transfer', 'Cash', 'Online', 'Check'])],
            'reference' => ['nullable', 'string', 'max:60'],
            'paidAt' => ['nullable', 'string', 'regex:/^\d{4}-\d{2}-\d{2}$/'],
            'description' => ['nullable', 'string', 'max:2000'],
        ]);

        $studentId = (int) $validated['studentId'];
        $amount = (int) $validated['amount'];
        $method = $validated['method'];
        $reference = trim((string) ($validated['reference'] ?? ''));
        $paidAt = $validated['paidAt'] ?? now()->toDateString();
        $description = (string) ($validated['description'] ?? 'Tuition fee payment');

        try {
            $result = DB::transaction(function () use ($studentId, $amount, $method, $reference, $paidAt, $description) {
                $student = Student::where('id', $studentId)->lockForUpdate()->first();
                if (! $student) {
                    throw new \RuntimeException('Student not found.', 404);
                }

                $remaining = max(0, (int) $student->total_fees - (int) $student->paid_fees);
                if ($remaining === 0) {
                    throw new \RuntimeException('This student has already paid all fees.', 400);
                }

                $appliedAmount = min($amount, $remaining);
                $payment = Payment::create([
                    'student_id' => $studentId,
                    'amount' => $appliedAmount,
                    'method' => $method,
                    'status' => $appliedAmount === $remaining ? 'paid' : 'partial',
                    'reference' => $reference !== '' ? $reference : 'PAY-'.substr((string) now()->getTimestampMs(), -8),
                    'paid_at' => $paidAt,
                    'description' => $description,
                ]);

                $student->paid_fees = (int) $student->paid_fees + $appliedAmount;
                $student->save();

                return ['payment' => $payment, 'student' => $student];
            });
        } catch (\RuntimeException $e) {
            $code = $e->getCode();
            $status = is_int($code) && $code >= 400 && $code < 600 ? $code : 400;
            // Match Next behavior: "Student not found." -> 404, others -> 400
            $status = $e->getMessage() === 'Student not found.' ? 404 : 400;
            return response()->json(['error' => $e->getMessage()], $status);
        } catch (\Throwable $e) {
            return response()->json(['error' => 'Unable to record payment.'], 500);
        }

        $this->activityLogger->log(
            'payment',
            'Fee payment received',
            $result['student']->first_name.' '.$result['student']->last_name.' paid $'.number_format($result['payment']->amount).' via '.$result['payment']->method.'.'
        );

        return response()->json($this->serialize($result['payment']), 201);
    }

    public function update(Request $request, string $id)
    {
        $paymentId = $this->parseId($id);
        if (! $paymentId) {
            return response()->json(['error' => 'Payment not found.'], 404);
        }

        $validated = $request->validate([
            'amount' => ['sometimes', 'integer', 'min:1', 'max:2000000000'],
            'method' => ['sometimes', 'string', Rule::in(['Credit Card', 'Bank Transfer', 'Cash', 'Online', 'Check'])],
            'reference' => ['sometimes', 'string', 'max:60'],
            'paidAt' => ['sometimes', 'string', 'regex:/^\d{4}-\d{2}-\d{2}$/'],
            'description' => ['sometimes', 'string', 'max:2000'],
        ]);

        if (empty($validated)) {
            return response()->json(['error' => 'Provide at least one payment field to update.'], 422);
        }

        try {
            $result = DB::transaction(function () use ($paymentId, $validated) {
                $payment = Payment::where('id', $paymentId)->lockForUpdate()->first();
                if (! $payment) {
                    throw new \RuntimeException('Payment not found.');
                }

                $student = Student::where('id', $payment->student_id)->lockForUpdate()->first();
                if (! $student) {
                    throw new \RuntimeException('Student not found.');
                }

                $amount = array_key_exists('amount', $validated) ? (int) $validated['amount'] : (int) $payment->amount;
                $paidFees = (int) $student->paid_fees - (int) $payment->amount + $amount;
                if ($paidFees < 0 || $paidFees > (int) $student->total_fees) {
                    throw new \RuntimeException("Updated payment would exceed the student's remaining fee balance.");
                }

                $updates = [];
                if (array_key_exists('amount', $validated)) $updates['amount'] = (int) $validated['amount'];
                if (array_key_exists('method', $validated)) $updates['method'] = $validated['method'];
                if (array_key_exists('reference', $validated)) $updates['reference'] = $validated['reference'];
                if (array_key_exists('paidAt', $validated)) $updates['paid_at'] = $validated['paidAt'];
                if (array_key_exists('description', $validated)) $updates['description'] = $validated['description'];

                // Match Next behavior: recompute status only when amount is updated.
                if (array_key_exists('amount', $validated)) {
                    $updates['status'] = $paidFees >= (int) $student->total_fees ? 'paid' : 'partial';
                }

                $payment->fill($updates);
                $payment->save();

                $student->paid_fees = $paidFees;
                $student->save();

                return ['payment' => $payment->fresh(), 'student' => $student->fresh()];
            });
        } catch (\RuntimeException $e) {
            $status = $e->getMessage() === 'Payment not found.' ? 404 : 400;
            return response()->json(['error' => $e->getMessage()], $status);
        } catch (\Throwable $e) {
            return response()->json(['error' => 'Unable to update payment.'], 500);
        }

        $this->activityLogger->log(
            'payment',
            'Payment updated',
            $result['student']->first_name.' '.$result['student']->last_name."'s payment ".$result['payment']->reference.' was updated.'
        );

        return response()->json($this->serialize($result['payment']));
    }

    public function destroy(Request $request, string $id)
    {
        $paymentId = $this->parseId($id);
        if (! $paymentId) {
            return response()->json(['error' => 'Payment not found.'], 404);
        }

        try {
            $result = DB::transaction(function () use ($paymentId) {
                $payment = Payment::where('id', $paymentId)->lockForUpdate()->first();
                if (! $payment) {
                    throw new \RuntimeException('Payment not found.');
                }

                $student = Student::where('id', $payment->student_id)->lockForUpdate()->first();
                if (! $student) {
                    throw new \RuntimeException('Student not found.');
                }

                $paidFees = max(0, (int) $student->paid_fees - (int) $payment->amount);
                $reference = $payment->reference;
                $studentName = $student->first_name.' '.$student->last_name;

                $payment->delete();
                $student->paid_fees = $paidFees;
                $student->save();

                return ['student' => $student, 'reference' => $reference, 'studentName' => $studentName];
            });
        } catch (\RuntimeException $e) {
            $status = $e->getMessage() === 'Payment not found.' ? 404 : 400;
            return response()->json(['error' => $e->getMessage()], $status);
        } catch (\Throwable $e) {
            return response()->json(['error' => 'Unable to delete payment.'], 500);
        }

        $this->activityLogger->log('payment', 'Payment deleted', $result['studentName']."'s payment ".$result['reference'].' was removed.');

        return response()->json(['success' => true]);
    }

    private function serialize(Payment $payment): array
    {
        return [
            'id' => $payment->id,
            'studentId' => (int) $payment->student_id,
            'amount' => (int) $payment->amount,
            'method' => $payment->method,
            'status' => $payment->status,
            'reference' => $payment->reference,
            'paidAt' => $payment->paid_at,
            'description' => $payment->description ?? '',
            'createdAt' => $payment->created_at?->toISOString(),
        ];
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
