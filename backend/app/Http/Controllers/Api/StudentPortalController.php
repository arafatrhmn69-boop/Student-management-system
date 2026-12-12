<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\StudentPortalService;
use Illuminate\Http\Request;

class StudentPortalController extends Controller
{
    public function __construct(private StudentPortalService $studentPortalService)
    {
    }

    public function show(Request $request)
    {
        $user = $request->user();
        if (! $user->student_id) {
            return response()->json(['error' => 'Your account is not linked to a student record yet.'], 404);
        }

        try {
            $portal = $this->studentPortalService->getStudentPortal((int) $user->student_id);
            if (! $portal) {
                return response()->json(['error' => 'Student record not found.'], 404);
            }
            return response()->json($portal);
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage() ?: 'Unable to load your portal.'], 500);
        }
    }
}
