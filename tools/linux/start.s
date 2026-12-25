        .intel_syntax noprefix
        .text
        .globl _start
        .type _start, @function
_start:
        xor     ebp, ebp
        mov     r9, rdx
        pop     rsi
        mov     rdx, rsp
        and     rsp, -16
        push    rax
        push    rsp
        xor     r8d, r8d
        xor     ecx, ecx
        lea     rdi, [rip + main]
        call    [rip + __libc_start_main@GOTPCREL]
        hlt

        .globl atexit
        .type atexit, @function
atexit:
        xor     esi, esi
        lea     rdx, [rip + __dso_handle]
        jmp     [rip + __cxa_atexit@GOTPCREL]
        .globl pthread_atfork
        .type pthread_atfork, @function
pthread_atfork:
        lea     rcx, [rip + __dso_handle]
        jmp     [rip + __register_atfork@GOTPCREL]

        .hidden __dso_handle
        .globl __dso_handle
        .section .data.rel.ro, "aw"
        .balign 8
__dso_handle:
        .quad   __dso_handle
        .section .note.GNU-stack, "", @progbits
