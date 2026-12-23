// A line through all points that never overshoots them.
export const smooth = (points) => {
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length; i += 1) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const mid = (x0 + x1) / 2;
    d += `C${mid} ${y0} ${mid} ${y1} ${x1} ${y1}`;
  }
  return d;
};
