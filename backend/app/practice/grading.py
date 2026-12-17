def blank(values: list[str]) -> bool:
    return not any(value.strip() for value in values)


def grade(snapshot, values):
    if blank(values):
        return 0
    if snapshot["manual"]:
        return None
    keys = snapshot["keys"]
    points = snapshot["points"]
    if snapshot["kind"] == "填空":

        def norm(s):
            if snapshot["trim"]:
                s = s.strip()
            return s.lower() if snapshot["ignoreCase"] else s

        return (
            points
            * sum(
                norm(x) in [norm(y) for y in k.split("|")] for x, k in zip(values, keys)
            )
            / len(keys)
        )
    chosen = set(values)
    return points * len(chosen) / len(keys) if chosen <= set(keys) else 0
