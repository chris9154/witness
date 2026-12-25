#ifdef __APPLE__
#define S(name) _##name
#define INTERPOSE(name) .quad S(standin_##name), S(name)
.section __DATA,__interpose,regular,no_dead_strip
.p2align 3
table:
INTERPOSE(pthread_sigmask)
INTERPOSE(sigaction)
INTERPOSE(sigpending)
INTERPOSE(pread)
INTERPOSE(rename)
INTERPOSE(renameat)
INTERPOSE(unlink)
INTERPOSE(unlinkat)
INTERPOSE(clock_gettime)
INTERPOSE(clock_gettime_nsec_np)
INTERPOSE(readlink)
INTERPOSE(accept)
.section __DATA,__mod_init_func,mod_init_funcs
.p2align 3
.quad S(standin_begin)
.data
#else
#define S(name) name
#define INTERPOSE(name) .globl name; .type name, @function; name: jmp standin_##name@PLT; .size name, .-name
.text
INTERPOSE(pthread_sigmask)
INTERPOSE(sigaction)
INTERPOSE(sigpending)
INTERPOSE(pread)
INTERPOSE(rename)
INTERPOSE(renameat)
.globl pread64; .type pread64, @function; pread64: jmp standin_pread@PLT
INTERPOSE(unlink)
INTERPOSE(unlinkat)
INTERPOSE(clock_gettime)
.section .init_array,"aw"
.p2align 3
.quad standin_begin
.data
#endif
.p2align 3
state: .space 256

.text
.p2align 4
.globl S(standin_table), S(standin_state), S(standin_with_test_at), S(standin_one_more)
#ifdef __aarch64__
S(standin_table): adrp x0, table@PAGE
    add x0, x0, table@PAGEOFF
    ret
S(standin_state): adrp x0, state@PAGE
    add x0, x0, state@PAGEOFF
    ret
S(standin_with_test_at): adrp x0, S(standin_with_test)@PAGE
    add x0, x0, S(standin_with_test)@PAGEOFF
    ret
S(standin_one_more): mov x1, #1
    ldaddal x1, x0, [x0]
    add x0, x0, #1
    ret
#else
standin_table: xor %eax, %eax
    ret
standin_state: lea state(%rip), %rax
    ret
standin_with_test_at: mov standin_with_test@GOTPCREL(%rip), %rax
    ret
standin_one_more: mov $1, %eax
    lock xadd %rax, (%rdi)
    inc %rax
    ret
.section .note.GNU-stack,"",@progbits
#endif
