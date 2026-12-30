<?php

declare(strict_types=1);

return [
    'service_fee_amount' => (int) env('EATSY_SERVICE_FEE_AMOUNT', 1000),
    'default_prep_minutes' => (int) env('EATSY_DEFAULT_PREP_MINUTES', 10),
    'max_menu_image_kb' => (int) env('EATSY_MAX_MENU_IMAGE_KB', 5120),
    'low_stock_threshold' => (int) env('EATSY_LOW_STOCK_THRESHOLD', 5),
    'default_seed_password' => (string) env('EATSY_DEFAULT_SEED_PASSWORD', 'password'),
    'qris_expiry_minutes' => (int) env('EATSY_QRIS_EXPIRY_MINUTES', 10),
    'payment_gateway' => (string) env('EATSY_PAYMENT_GATEWAY', 'simulated_qris'),
    'payment_webhook_secret' => (string) env('PAYMENT_WEBHOOK_SECRET', 'eatsy-local-webhook-secret'),
    'canteen_timezone' => (string) env('EATSY_CANTEEN_TIMEZONE', env('APP_TIMEZONE', 'Asia/Jakarta')),
    'canteen_open_time' => (string) env('EATSY_CANTEEN_OPEN_TIME', '08:00:00'),
    'canteen_close_time' => (string) env('EATSY_CANTEEN_CLOSE_TIME', '16:00:00'),
    'preorder_min_lead_minutes' => (int) env('EATSY_PREORDER_MIN_LEAD_MINUTES', 15),
    'eta_minutes_per_active_order' => (int) env('EATSY_ETA_MINUTES_PER_ACTIVE_ORDER', 3),
];
