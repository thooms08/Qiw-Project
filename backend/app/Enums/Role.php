<?php

namespace App\Enums;

enum Role: string
{
    case Customer = 'customer';
    case Partner = 'partner';
    case Admin = 'admin';
}
