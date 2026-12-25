#if defined(__x86_64__)
.intel_syntax noprefix

#define LEAF1_ECX_FMA       (1 << 12)
#define LEAF1_ECX_SSE42     (1 << 20)
#define LEAF1_ECX_MOVBE     (1 << 22)
#define LEAF1_ECX_POPCNT    (1 << 23)
#define LEAF1_ECX_OSXSAVE   (1 << 27)
#define LEAF1_ECX_AVX       (1 << 28)
#define LEAF1_ECX_F16C      (1 << 29)
#define LEAF1_ECX_NEEDED    (LEAF1_ECX_FMA | LEAF1_ECX_SSE42 | LEAF1_ECX_MOVBE | LEAF1_ECX_POPCNT | LEAF1_ECX_AVX | LEAF1_ECX_F16C)

#define LEAF7_EBX_BMI1      (1 << 3)
#define LEAF7_EBX_AVX2      (1 << 5)
#define LEAF7_EBX_BMI2      (1 << 8)
#define LEAF7_EBX_NEEDED    (LEAF7_EBX_BMI1 | LEAF7_EBX_AVX2 | LEAF7_EBX_BMI2)

#define EXTENDED_FEATURES   0x80000001
#define EXTENDED_ECX_LZCNT_SHIFT 5
#define PACKED_LZCNT        1

#define XCR0_SSE_AND_AVX    6
#define WITHOUT_AVX         ~(LEAF1_ECX_AVX | LEAF7_EBX_AVX2)

#define BRAND_STRING        0x80000002
#define ROSETTA_BRAND_VIRT  0x74726956
#define ROSETTA_BRAND_UALA  0x416c6175
#define ROSETTA_BRAND_PPLE  0x656c7070

#define TEXT_BYTES          128
#define STDERR              2
#define LINUX_WRITE         1
#define LINUX_EXIT_GROUP    231
#define END_OF_NAMES        255
#define COMMA_SPACE         0x202c

.text

#if !defined(_WIN32)
.globl witness_lacks
.hidden witness_lacks
#endif
witness_lacks:
    mov r9, rdi
    mov eax, esi
    and esi, LEAF1_ECX_NEEDED
    and edx, LEAF7_EBX_NEEDED
    or esi, edx
    shr ecx, EXTENDED_ECX_LZCNT_SHIFT
    and ecx, PACKED_LZCNT
    or esi, ecx
    test eax, LEAF1_ECX_OSXSAVE
    jz .Lsystem_saves_no_avx_registers
    and r8d, XCR0_SSE_AND_AVX
    cmp r8d, XCR0_SSE_AND_AVX
    je .Lname_what_is_missing
.Lsystem_saves_no_avx_registers:
    and esi, WITHOUT_AVX
.Lname_what_is_missing:
    lea rdx, [rip + feature_names]
.Lnext_feature:
    movzx eax, byte ptr [rdx]
    inc rdx
    cmp eax, END_OF_NAMES
    je .Lreturn_length
    bt esi, eax
    jc .Lskip_name
    cmp rdi, r9
    je .Lcopy_name
    mov word ptr [rdi], COMMA_SPACE
    add rdi, 2
.Lcopy_name:
    mov al, [rdx]
    inc rdx
    test al, al
    je .Lnext_feature
    mov [rdi], al
    inc rdi
    jmp .Lcopy_name
.Lskip_name:
    mov al, [rdx]
    inc rdx
    test al, al
    jne .Lskip_name
    jmp .Lnext_feature
.Lreturn_length:
    mov rax, rdi
    sub rax, r9
    ret

require_x86_64_v3:
    push rbx
#if defined(_WIN32)
    push rsi
    push rdi
#endif
    sub rsp, TEXT_BYTES
    xor eax, eax
    cpuid
    mov r10d, eax
    mov eax, 1
    cpuid
    mov esi, ecx
    xor r11d, r11d
    cmp r10d, 7
    jb .Lread_extended_features
    mov eax, 7
    xor ecx, ecx
    cpuid
    mov r11d, ebx
.Lread_extended_features:
    mov eax, EXTENDED_FEATURES
    cpuid
    mov r10d, ecx
    test esi, LEAF1_ECX_OSXSAVE
    jz .Lcheck_for_rosetta
    xor ecx, ecx
    xgetbv
    mov r8d, eax
    jmp .Lcheck_features
.Lcheck_for_rosetta:
    xor r8d, r8d
    mov eax, BRAND_STRING
    cpuid
    cmp eax, ROSETTA_BRAND_VIRT
    jne .Lcheck_features
    cmp ebx, ROSETTA_BRAND_UALA
    jne .Lcheck_features
    cmp ecx, ROSETTA_BRAND_PPLE
    jne .Lcheck_features
    or esi, LEAF1_ECX_OSXSAVE
    mov r8d, XCR0_SSE_AND_AVX
.Lcheck_features:
    mov rdi, rsp
    mov edx, r11d
    mov ecx, r10d
    call witness_lacks
    test eax, eax
    je .Lprocessor_is_suitable
    mov ebx, eax
    lea rsi, [rip + message_start]
    lea rdx, [rip + message_rest]
    sub rdx, rsi
    call write_to_stderr
    mov rsi, rsp
    mov edx, ebx
    call write_to_stderr
    lea rsi, [rip + message_rest]
    lea rdx, [rip + message_end]
    sub rdx, rsi
    call write_to_stderr
#if defined(_WIN32)
    mov ecx, 1
    call _exit
#else
    mov edi, 1
    mov eax, LINUX_EXIT_GROUP
    syscall
#endif
.Lprocessor_is_suitable:
    add rsp, TEXT_BYTES
#if defined(_WIN32)
    pop rdi
    pop rsi
#endif
    pop rbx
    ret

write_to_stderr:
#if defined(_WIN32)
    sub rsp, 40
    mov r8d, edx
    mov rdx, rsi
    mov ecx, STDERR
    call _write
    add rsp, 40
#else
    mov edi, STDERR
    mov eax, LINUX_WRITE
    syscall
#endif
    ret

#if defined(_WIN32)
.section .rdata,"dr"
#else
.section .rodata
#endif
feature_names:
    .byte 20
    .asciz "SSE4.2"
    .byte 23
    .asciz "POPCNT"
    .byte 22
    .asciz "MOVBE"
    .byte 28
    .asciz "AVX"
    .byte 29
    .asciz "F16C"
    .byte 12
    .asciz "FMA"
    .byte 5
    .asciz "AVX2"
    .byte 3
    .asciz "BMI"
    .byte 8
    .asciz "BMI2"
    .byte 0
    .asciz "LZCNT"
    .byte END_OF_NAMES
message_start:
    .ascii "This processor lacks "
message_rest:
    .ascii ". Witness needs the instructions of x86-64-v3, among them AVX2 and FMA. In a virtual machine, let it have the processor of its host (QEMU: -cpu host)\n"
message_end:

#if defined(_WIN32)
.section .CRT$XCB,"dr"
    .p2align 3
    .quad require_x86_64_v3
#else
.section .init_array.00101, "aw", @init_array
    .p2align 3
    .quad require_x86_64_v3
.section .note.GNU-stack, "", @progbits
#endif
#endif
