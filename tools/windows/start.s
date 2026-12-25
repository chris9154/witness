        .intel_syntax noprefix

        .equ    CONSOLE_PROGRAM, 1
        .equ    ARGUMENTS_WITHOUT_WILDCARDS, 1
        .equ    STDOUT, 1
        .equ    NO_PRINTF_OPTIONS, 0
        .equ    C99_SNPRINTF, 2
        .equ    DEFAULT_LOCALE, 0
        .equ    PAGE, 4096
        .equ    TLS_ALIGN_16, 0x500000
        .equ    SAVED_VECTORS, 168
        .equ    FIFTH_ARGUMENT, SAVED_VECTORS + 2 * 8 + 8 + 4 * 8

        .text
        .globl mainCRTStartup
mainCRTStartup:
        sub     rsp, 56
        mov     ecx, CONSOLE_PROGRAM
        call    _set_app_type
        mov     ecx, ARGUMENTS_WITHOUT_WILDCARDS
        call    _configure_narrow_argv
        call    _initialize_narrow_environment
        lea     rsi, [rip + first_constructor]
        lea     rdi, [rip + last_constructor]
next_constructor:
        cmp     rsi, rdi
        jae     run_main
        mov     rax, [rsi]
        test    rax, rax
        je      skip_constructor
        call    rax
skip_constructor:
        add     rsi, 8
        jmp     next_constructor
run_main:
        call    __p___argc
        mov     ebx, [rax]
        call    __p___argv
        mov     rdi, [rax]
        call    _get_initial_narrow_environment
        mov     r8, rax
        mov     rdx, rdi
        mov     ecx, ebx
        call    main
        mov     ecx, eax
        call    exit
        int3

        .globl __chkstk
__chkstk:
        mov     r10, rsp
        add     r10, 8
        mov     r11, r10
        sub     r11, rax
        jae     touch_page
        xor     r11d, r11d
touch_page:
        sub     r10, PAGE
        cmp     r10, r11
        jb      touch_last_page
        test    byte ptr [r10], 0
        jmp     touch_page
touch_last_page:
        test    byte ptr [r11], 0
        ret

        .globl printf
printf:
        mov     [rsp + 8], rcx
        mov     [rsp + 16], rdx
        mov     [rsp + 24], r8
        mov     [rsp + 32], r9
        sub     rsp, 56
        mov     ecx, STDOUT
        call    __acrt_iob_func
        mov     rdx, rax
        mov     ecx, NO_PRINTF_OPTIONS
        mov     r8, [rsp + 64]
        mov     r9d, DEFAULT_LOCALE
        lea     rax, [rsp + 72]
        mov     [rsp + 32], rax
        call    __stdio_common_vfprintf
        add     rsp, 56
        ret

        .globl snprintf
snprintf:
        mov     [rsp + 8], rcx
        mov     [rsp + 16], rdx
        mov     [rsp + 24], r8
        mov     [rsp + 32], r9
        sub     rsp, 56
        mov     r9, r8
        mov     r8, rdx
        mov     rdx, rcx
        mov     ecx, C99_SNPRINTF
        mov     qword ptr [rsp + 32], DEFAULT_LOCALE
        lea     rax, [rsp + 88]
        mov     [rsp + 40], rax
        call    __stdio_common_vsprintf
        add     rsp, 56
        ret

        .section .CRT$XCA,"dr"
        .p2align 3
first_constructor:
        .quad   0
        .section .CRT$XCZ,"dr"
        .p2align 3
last_constructor:
        .quad   0

        .data
        .globl _fltused
_fltused:
        .long   0x9875
        .globl _tls_index
_tls_index:
        .long   0
        .section .tls,"dw"
        .p2align 4
        .globl _tls_start
_tls_start:
        .quad   0
        .section .tls$ZZZ,"dw"
        .globl _tls_end
_tls_end:
        .quad   0
        .section .CRT$XLA,"dr"
        .p2align 3
        .quad   0
        .section .CRT$XLB,"dr"
        .p2align 3
callbacks:
        .section .CRT$XLZ,"dr"
        .p2align 3
        .quad   0
        .section .rdata$T,"dr"
        .p2align 3
        .globl _tls_used
_tls_used:
        .quad   _tls_start
        .quad   _tls_end
        .quad   _tls_index
        .quad   callbacks
        .long   0
        .long   TLS_ALIGN_16

        .text
        .globl witness_table
witness_table:
        push    rsi
        push    rdi
        sub     rsp, SAVED_VECTORS
        movups  [rsp], xmm6
        movups  [rsp + 16], xmm7
        movups  [rsp + 32], xmm8
        movups  [rsp + 48], xmm9
        movups  [rsp + 64], xmm10
        movups  [rsp + 80], xmm11
        movups  [rsp + 96], xmm12
        movups  [rsp + 112], xmm13
        movups  [rsp + 128], xmm14
        movups  [rsp + 144], xmm15
        test    byte ptr [rsp - PAGE], 0
        test    byte ptr [rsp - 2 * PAGE], 0
        test    byte ptr [rsp - 3 * PAGE], 0
        test    byte ptr [rsp - 4 * PAGE], 0
        mov     rax, rcx
        mov     rdi, rdx
        mov     rsi, r8
        mov     rdx, r9
        mov     rcx, [rsp + FIFTH_ARGUMENT]
        mov     r8, [rsp + FIFTH_ARGUMENT + 8]
        mov     r9, [rsp + FIFTH_ARGUMENT + 16]
        call    rax
        movups  xmm6, [rsp]
        movups  xmm7, [rsp + 16]
        movups  xmm8, [rsp + 32]
        movups  xmm9, [rsp + 48]
        movups  xmm10, [rsp + 64]
        movups  xmm11, [rsp + 80]
        movups  xmm12, [rsp + 96]
        movups  xmm13, [rsp + 112]
        movups  xmm14, [rsp + 128]
        movups  xmm15, [rsp + 144]
        add     rsp, SAVED_VECTORS
        pop     rdi
        pop     rsi
        ret
