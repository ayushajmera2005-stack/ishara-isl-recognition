;; Multiply one packed input row by all output filters in contiguous memory.
;; Input starts at 0. Weights start at $base. Output starts at byte 4096.
(module
 (memory (export "memory") 48)
 (func (export "run") (param $base i32) (param $width i32) (param $count i32)
   (local $p i32) (local $out i32) (local $acc v128) (local $sum f32)
   (local.set $out (i32.const 4096))
   (loop $channel
     (local.set $p (i32.const 0))
     (local.set $acc (v128.const f32x4 0 0 0 0))
     (loop $columns
       (local.set $acc (f32x4.add (local.get $acc)
         (f32x4.mul (v128.load (local.get $p)) (v128.load (local.get $base)))))
       (local.set $base (i32.add (local.get $base) (i32.const 16)))
       (local.set $p (i32.add (local.get $p) (i32.const 16)))
       (br_if $columns (i32.lt_u (local.get $p) (local.get $width))))
     (local.set $sum (f32.add
       (f32.add (f32x4.extract_lane 0 (local.get $acc)) (f32x4.extract_lane 1 (local.get $acc)))
       (f32.add (f32x4.extract_lane 2 (local.get $acc)) (f32x4.extract_lane 3 (local.get $acc)))))
     (f32.store (local.get $out) (local.get $sum))
     (local.set $out (i32.add (local.get $out) (i32.const 4)))
     (local.set $count (i32.sub (local.get $count) (i32.const 1)))
     (br_if $channel (local.get $count)))))
