"""从白金之星的远臂刺拳、近臂直拳和上勾拳提炼可复用的出拳关节表。"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Pose:
    lean: int
    drop: int
    far: tuple
    near: tuple
    near_front: bool = False
    effort: bool = False


FAR_GUARD = (8, 3, 12, 8, 10, -1)
NEAR_GUARD = (-8, 4, -11, 9, -3, 0)
GUARD = Pose(0, 0, FAR_GUARD, NEAR_GUARD)
FAR_LOAD = Pose(-2, 1, (8, 3, 8, 10, 5, 5), (-8, 4, -10, 8, -2, -1))
FAR_HIT = Pose(2, 0, (8, 3, 17, 4, 27, 3), NEAR_GUARD, effort=True)
FAR_PULL = Pose(1, 0, (8, 3, 15, 6, 19, 4), NEAR_GUARD)
NEAR_LOAD = Pose(-2, 1, FAR_GUARD, (-8, 4, -15, 9, -9, 5), True)
NEAR_HIT = Pose(3, 0, FAR_GUARD, (-7, 4, 7, 7, 24, 5), True, True)
NEAR_PULL = Pose(1, 0, FAR_GUARD, (-7, 4, 1, 10, 11, 6), True)
UP_LOAD = Pose(-1, 3, FAR_GUARD, (-8, 5, -14, 11, -8, 17), True)
UP_HIT = Pose(2, -1, FAR_GUARD, (-7, 4, 4, 7, 14, -8), True, True)
UP_PULL = Pose(1, -2, (8, 3, 12, 9, 10, 2), (-7, 4, 3, 6, 10, -3), True)
FIN_LOAD = Pose(-3, 2, (-1 + 8, 3, 7, 11, 10, 2), (-8, 4, -15, 10, -11, 6), True)
FIN_HIT = Pose(4, -1, (8, 3, 13, 8, 11, -1), (-7, 4, 8, 5, 27, 4), True, True)
FIN_PULL = Pose(1, 0, FAR_GUARD, (-7, 4, 3, 9, 15, 5), True)

# 上突、横突和连打使用同一组实际肩、肘、腕关节，动作间没有移植残影。
ROWS = {
    "box_jab": ((FAR_LOAD, FAR_HIT, FAR_PULL, GUARD), 12, "oneshot"),
    "box_cross": ((NEAR_LOAD, NEAR_HIT, NEAR_PULL, GUARD), 12, "oneshot"),
    "box_upper": ((UP_LOAD, UP_HIT, UP_PULL, GUARD), 12, "oneshot"),
    "box_finish": ((FIN_LOAD, FIN_HIT, FIN_PULL, GUARD), 12, "oneshot"),
    "box_rush": ((FAR_LOAD, FAR_HIT, FAR_PULL, NEAR_LOAD, NEAR_HIT, NEAR_PULL), 24, "loop"),
}


def body_pose(pose, reach=1.0):
    """第三部和第五部画笔共用的躯干坐标。比例只改变出拳距离。"""
    def arm(points):
        a, b, c, d, e, f = points
        return a, b, a + round((c - a) * reach), d, a + round((e - a) * reach), f

    far_leg = (3, 19, 5 - pose.lean // 2, 26, 3 - pose.lean // 2, 35)
    near_leg = (-3, 19, -6 - pose.lean // 2, 26, -10 - pose.lean // 2, 34)
    return dict(lean=pose.lean, far=arm(pose.far), near=arm(pose.near),
                legs=(far_leg, near_leg), sy=pose.drop, near_front=pose.near_front,
                shout=pose.effort, w=64)


def rig_pose(pose, arm_length):
    """第四部关节画笔用向上为正、以肩为原点的手臂坐标。"""
    def arm(points):
        ax, ay, ex, ey, fx, fy = points
        k = arm_length / 22
        return ((round((ex - ax) * k), round((ay - ey) * k)),
                (round((fx - ax) * k), round((ay - fy) * k)))

    return dict(lean=round(pose.lean * .65), drop=pose.drop, aF=arm(pose.far), aN=arm(pose.near),
                head="r" if pose.effort else "n", aF_front=not pose.near_front,
                aN_back=not pose.near_front, fistN=4, fistF=4)
