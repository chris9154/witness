.section __DATA,__interpose,regular,no_dead_strip
.p2align 3
table:
.quad _standin_dlopen, _dlopen
.quad _standin_sysctlbyname, _sysctlbyname
.section __DATA,__mod_init_func,mod_init_funcs
.p2align 3
.quad _standin_begin
.data
.p2align 3
state: .space 1024

.text
.p2align 4
.globl _standin_state, _objc_msgSend
_standin_state: adrp x0, state@PAGE
    add x0, x0, state@PAGEOFF
    ret
_objc_msgSend: stp x29, x30, [sp, #-16]!
    mov x29, sp
    bl _standin_message
    adrp x9, state@PAGE
    ldr d0, [x9, state@PAGEOFF]
    ldp x29, x30, [sp], #16
    ret
