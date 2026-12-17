"""The household's day for other apps (GET /groups/{id}/today).

The test day is Tuesday, 24 November 2026 (tests/support.py).
"""

import unittest

from tests.test_tasks import TaskTestCase


class TodayTest(TaskTestCase):
    def today(self, query: str = "", expect: int = 200) -> dict:
        response = self.alex.get(f"{self.base}/today{query}")
        self.assertEqual(response.status_code, expect, response.text)
        return response.json()

    def test_due_and_overdue_soonest_first_with_whose_turn(self):
        self.create(title="Fenster", due_on="2026-11-20", assign_mode="person", assignee_id=self.emma_id)
        self.create(title="Bad", due_on="2026-11-24", assign_mode="rotation", rotation=[self.sam_id, self.alex_id])
        self.create(title="Müll", due_on="2026-11-24")
        self.create(title="Morgen", due_on="2026-11-25")
        self.create(title="Irgendwann")
        day = self.today()
        self.assertEqual(day["date"], "2026-11-24")
        self.assertEqual(
            [(t["title"], t["list"], t["due_on"], t["overdue_days"], t["turn_name"]) for t in day["due"]],
            [
                ("Fenster", "Wohnung", "2026-11-20", 4, "Emma"),
                ("Bad", "Wohnung", "2026-11-24", 0, "Sam"),
                ("Müll", "Wohnung", "2026-11-24", 0, None),
            ],
        )
        self.assertEqual((day["more"], day["done"]), (0, 0))

    def test_tomorrow_is_only_what_falls_due_then(self):
        self.create(title="Fenster", due_on="2026-11-20")
        self.create(title="Morgen", due_on="2026-11-25")
        day = self.today("?date=2026-11-25")
        self.assertEqual((day["date"], [t["title"] for t in day["due"]]), ("2026-11-25", ["Morgen"]))
        self.assertEqual(day["due"][0]["overdue_days"], 0)

    def test_only_today_or_tomorrow(self):
        for value in ("2026-11-23", "2026-11-26"):
            response = self.alex.get(f"{self.base}/today?date={value}")
            self.assertEqual((response.status_code, response.json()["detail"]["code"]), (422, "date_out_of_range"))

    def test_done_closed_and_archived_are_left_out(self):
        done = self.create(title="Erledigt", due_on="2026-11-24")
        self.act(done, "done")
        other = self.alex.post(f"{self.base}/lists", json={"name": "Garten"}).json()
        self.create(title="Im Archiv", due_on="2026-11-24", list_id=other["id"])
        self.alex.patch(f"{self.base}/lists/{other['id']}", json={"version": other["version"], "archived": True})
        day = self.today()
        self.assertEqual((day["due"], day["done"]), ([], 1))

    def test_long_days_are_cut_and_counted(self):
        for number in range(23):
            self.create(title=f"Aufgabe {number}", due_on="2026-11-24")
        day = self.today()
        self.assertEqual((len(day["due"]), day["more"]), (20, 3))


if __name__ == "__main__":
    unittest.main()
