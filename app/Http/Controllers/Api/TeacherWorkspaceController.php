<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\TeacherWorkspaceService;
use Illuminate\Http\Request;

class TeacherWorkspaceController extends Controller
{
    public function __construct(private TeacherWorkspaceService $teacherWorkspaceService)
    {
    }

    public function show(Request $request)
    {
        $user = $request->user();
        try {
            return response()->json($this->teacherWorkspaceService->getTeacherWorkspace($user->email, $user->name));
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage() ?: 'Unable to load your teaching workspace.'], 500);
        }
    }
}
