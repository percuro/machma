"""Taking a task, its steps, doing it together, and starting afresh, through the API.

The test day is Tuesday, 24 November 2026 (tests/support.py).
"""

import unittest

from tests.test_tasks import TODAY, TaskTestCase, code

WEEKLY = {"freq": "week"}


class TakeTests(TaskTestCase):
    def take(self, task: dict, client=None, method: str = "put"):
        return getattr(client or self.alex, method)(f"{self.base}/tasks/{task['id']}/take")

    def test_a_taken_task_is_theirs_for_this_date_only(self):
        task = self.create(rule=WEEKLY)
        self.assertEqual((task["assignee_id"], task["taken_by"]), (None, None))
        taken = self.take(task, self.sam).json()["task"]
        self.assertEqual((taken["assignee_id"], taken["taken_by"]), (self.sam_id, self.sam_id))
        self.assertEqual((taken["assign_mode"], taken["version"]), ("open", task["version"]))
        # Ticked off without saying for whom, it counts for who took it
        done = self.act(taken, "done")
        self.assertEqual(done["completion"]["done_by"], self.sam_id)
        self.assertEqual(done["task"]["taken_by"], None)
        # Undo brings back who had taken it
        undone = self.alex.post(f"{self.base}/completions/{done['completion']['id']}/undo").json()["task"]
        self.assertEqual(undone["taken_by"], self.sam_id)
        self.assertIsNone(self.act(undone, "skip")["task"]["taken_by"])

    def test_postponing_keeps_it(self):
        for fields in (
            {},
            {"due_on": TODAY},
            {"rule": WEEKLY},
            {"rule": {"freq": "day", "interval": 9, "base": "floating"}},
        ):
            with self.subTest(**fields):
                taken = self.take(self.create(**fields)).json()["task"]
                self.assertEqual(self.act(taken, "postpone", due_on="2026-11-27")["task"]["taken_by"], self.alex_id)

    def test_the_second_one_hears_that_it_is_taken(self):
        task = self.create()
        self.assertEqual(self.take(task).status_code, 200)
        self.assertEqual(self.take(task).status_code, 200)
        self.assertEqual(code(self.take(task, self.sam), 409), "taken_already")
        released = self.take(task, self.sam, "delete").json()["task"]
        self.assertIsNone(released["taken_by"])
        self.assertEqual(self.take(task, self.sam).json()["task"]["taken_by"], self.sam_id)

    def test_a_take_of_an_earlier_date_does_not_block(self):
        task = self.create(rule=WEEKLY)
        self.take(task, self.sam)
        after = self.act(task, "done")["task"]
        self.assertEqual(self.take(after).json()["task"]["taken_by"], self.alex_id)

    def test_only_what_is_open_to_anyone(self):
        mine = self.create(assign_mode="person", assignee_id=self.sam_id)
        self.assertEqual(code(self.take(mine), 422), "take_open_only")
        done = self.act(self.create(), "done")["task"]
        self.assertEqual(code(self.take(done), 409), "task_closed")
        # Given to someone afterwards, the take no longer counts
        task = self.create()
        self.take(task, self.sam)
        body = {"version": task["version"], "assign_mode": "person", "assignee_id": self.alex_id}
        changed = self.alex.patch(f"{self.base}/tasks/{task['id']}", json=body).json()
        self.assertEqual((changed["assignee_id"], changed["taken_by"]), (self.alex_id, None))

    def test_other_apps_see_who_took_it(self):
        task = self.create(rule=WEEKLY)
        self.take(task, self.sam)
        [entry] = self.alex.get(f"{self.base}/today").json()["due"]
        self.assertEqual((entry["turn_name"], entry["mine"]), ("Sam", False))
        [entry] = self.sam.get(f"{self.base}/today").json()["due"]
        self.assertTrue(entry["mine"])

    def test_who_left_no_longer_has_it(self):
        task = self.create()
        self.take(task, self.sam)
        self.alex.patch(f"{self.base}/members/{self.sam_id}", json={"active": False})
        [shown] = self.board()["tasks"]
        self.assertIsNone(shown["taken_by"])
        self.assertEqual(self.take(task).json()["task"]["taken_by"], self.alex_id)


class StepTests(TaskTestCase):
    def tick(self, task: dict, index: int, method: str = "put", client=None):
        step = task["steps"][index]
        return getattr(client or self.alex, method)(f"{self.base}/tasks/{task['id']}/steps/{step['id']}/tick")

    @staticmethod
    def shown(task: dict) -> list:
        return [(step["title"], step["done"]) for step in task["steps"]]

    def test_steps_are_open_again_with_the_next_date(self):
        task = self.create(rule=WEEKLY, steps=[{"title": " Spiegel "}, {"title": "Dusche"}])
        self.assertEqual(self.shown(task), [("Spiegel", False), ("Dusche", False)])
        ticked = self.tick(task, 1, client=self.sam).json()["task"]
        self.assertEqual(self.shown(ticked), [("Spiegel", False), ("Dusche", True)])
        self.assertEqual(ticked["version"], task["version"])
        moved = self.act(task, "postpone", due_on="2026-11-26")["task"]
        self.assertEqual(self.shown(moved)[1], ("Dusche", True))
        done = self.act(moved, "done")
        self.assertEqual(self.shown(done["task"]), [("Spiegel", False), ("Dusche", False)])
        undone = self.alex.post(f"{self.base}/completions/{done['completion']['id']}/undo").json()["task"]
        self.assertEqual(self.shown(undone)[1], ("Dusche", True))
        self.assertEqual(self.shown(self.tick(undone, 1, "delete").json()["task"])[1], ("Dusche", False))

    def test_changing_the_list_keeps_the_ticks(self):
        task = self.create(steps=[{"title": "Spiegel"}, {"title": "Dusche"}])
        self.tick(task, 1)
        mirror, shower = task["steps"]
        steps = [{"id": shower["id"], "title": "Dusche und Wanne"}, {"title": "Boden"}]
        body = {"version": task["version"], "steps": steps}
        changed = self.alex.patch(f"{self.base}/tasks/{task['id']}", json=body).json()
        self.assertEqual(self.shown(changed), [("Dusche und Wanne", True), ("Boden", False)])
        self.assertEqual(changed["steps"][0]["id"], shower["id"])
        gone = self.alex.put(f"{self.base}/tasks/{task['id']}/steps/{mirror['id']}/tick")
        self.assertEqual(code(gone, 404), "step_not_found")
        # Without the field they stay, an empty list removes them
        body = {"version": changed["version"], "title": "Bad"}
        changed = self.alex.patch(f"{self.base}/tasks/{task['id']}", json=body).json()
        self.assertEqual(len(changed["steps"]), 2)
        body = {"version": changed["version"], "steps": []}
        self.assertEqual(self.alex.patch(f"{self.base}/tasks/{task['id']}", json=body).json()["steps"], [])

    def test_a_step_of_another_task_is_none_of_this_one(self):
        first, second = self.create(steps=[{"title": "Spiegel"}]), self.create(title="Küche")
        step = first["steps"][0]["id"]
        self.assertEqual(
            code(self.alex.put(f"{self.base}/tasks/{second['id']}/steps/{step}/tick"), 404), "step_not_found"
        )
        # Sent with a new task or another one it is simply a new step
        body = {"version": second["version"], "steps": [{"id": step, "title": "Herd"}]}
        changed = self.alex.patch(f"{self.base}/tasks/{second['id']}", json=body).json()
        self.assertNotEqual(changed["steps"][0]["id"], step)

    def test_limits_and_deleting(self):
        for steps in ([{"title": "  "}], [{"title": "x" * 121}], [{"title": "x"}] * 21):
            with self.subTest(count=len(steps)):
                body = {"list_id": self.list_id, "title": "Bad", "steps": steps}
                self.assertEqual(self.alex.post(f"{self.base}/tasks", json=body).status_code, 422)
        task = self.create(steps=[{"title": "Spiegel"}])
        self.assertEqual(self.alex.delete(f"{self.base}/tasks/{task['id']}").status_code, 204)
        self.create(steps=[{"title": "Spiegel"}])
        [exported] = self.alex.get(f"{self.base}/export.json").json()["tasks"]
        self.assertEqual(exported["steps"], ["Spiegel"])
        self.assertEqual(self.alex.delete(f"{self.base}/lists/{self.list_id}").status_code, 204)


class TogetherTests(TaskTestCase):
    def shares(self, **params) -> dict:
        found = self.alex.get(f"{self.base}/distribution", params=params).json()
        return {share["user_id"]: share["done"] for share in found["shares"]}

    def test_it_counts_for_each_of_them_and_is_one_entry(self):
        task = self.create()
        done = self.act(task, "done", done_by=self.alex_id, done_with=[self.emma_id, self.emma_id, self.alex_id])
        self.assertEqual(done["completion"]["done_with"], [self.emma_id])
        self.assertEqual(self.shares(), {self.alex_id: 1, self.sam_id: 0, self.emma_id: 1})
        entries = self.alex.get(f"{self.base}/distribution", params={"user_id": self.emma_id}).json()["completions"]
        self.assertEqual([entry["id"] for entry in entries], [done["completion"]["id"]])
        self.assertEqual(self.alex.get(f"{self.base}/today").json()["done"], 1)
        self.alex.post(f"{self.base}/completions/{done['completion']['id']}/undo")
        self.assertEqual(set(self.shares().values()), {0})

    def test_the_turn_passes_on_when_it_was_one_of_them(self):
        order = [self.alex_id, self.sam_id, self.emma_id]
        task = self.create(rule=WEEKLY, assign_mode="rotation", rotation=order)
        after = self.act(task, "done", done_by=self.sam_id, done_with=[self.alex_id])["task"]
        self.assertEqual(after["assignee_id"], self.sam_id)
        after = self.act(after, "done", done_by=self.alex_id, done_with=[self.emma_id])["task"]
        self.assertEqual(after["assignee_id"], self.sam_id)

    def test_only_members(self):
        body = {"version": 1, "done_with": [4711]}
        response = self.alex.post(f"{self.base}/tasks/{self.create()['id']}/done", json=body)
        self.assertEqual(code(response, 422), "not_a_member")


class SpreadTests(TaskTestCase):
    def test_each_goes_to_its_day_and_nothing_counts(self):
        old = [self.create(title=f"Aufgabe {n}", due_on="2026-11-20") for n in range(3)]
        weekly = self.create(rule=WEEKLY, anchor_on="2026-11-17")
        changed = self.act(old[2], "postpone", due_on="2026-12-01")["task"]
        days = ["2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27"]
        items = [
            {"task_id": task["id"], "version": task["version"], "due_on": day}
            for task, day in zip([*old, weekly], days, strict=True)
        ]
        items.append({"task_id": 4711, "version": 1, "due_on": days[0]})
        answer = self.sam.post(f"{self.base}/tasks/spread", json={"items": items}).json()
        self.assertEqual([task["due_on"] for task in answer["tasks"]], [days[0], days[1], days[3]])
        self.assertEqual(answer["left"], [changed["id"], 4711])
        self.assertEqual(answer["tasks"][2]["series_due"], "2026-11-17")
        self.assertEqual(self.board()["recent"], [])

    def test_never_into_the_past(self):
        task = self.create(due_on="2026-11-20")
        other = self.create(due_on="2026-11-20")
        items = [
            {"task_id": task["id"], "version": 1, "due_on": "2026-11-25"},
            {"task_id": other["id"], "version": 1, "due_on": "2026-11-23"},
        ]
        response = self.alex.post(f"{self.base}/tasks/spread", json={"items": items})
        self.assertEqual(code(response, 422), "postpone_in_past")
        self.assertEqual({entry["due_on"] for entry in self.board()["tasks"]}, {"2026-11-20"})


if __name__ == "__main__":
    unittest.main()
