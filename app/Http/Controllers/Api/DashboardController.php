<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\DashboardService;

class DashboardController extends Controller
{
    public function __construct(private DashboardService $dashboardService)
    {
    }

    public function index()
    {
        try {
            return response()->json($this->dashboardService->getDashboardData());
        } catch (\Throwable $e) {
            return response()->json(['error' => 'Unable to load dashboard data.'], 500);
        }
    }
}
