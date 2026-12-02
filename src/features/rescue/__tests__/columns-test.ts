import { barrierColumns } from "../columns";

test.each([
  [404, 1, 2],
  [320, 1, 2],
  [393, 1.3, 2],
  [393, 1.5, 1],
  [320, 1.3, 1],
  [430, 2, 1],
])("%d wide at text size %d: %d column(s)", (width, fontScale, columns) => {
  expect(barrierColumns({ width, fontScale })).toBe(columns);
});
