import type { Course } from "@/lib/types";

export type CourseFilter = { query: string; searchBy: "name" | "professor"; category: string; area: string };
export function filterCourses(courses: Course[], filter: CourseFilter) {
  const keyword = filter.query.trim().toLocaleLowerCase("ko-KR");
  return courses.filter((course) => {
    const searchable = filter.searchBy === "name" ? `${course.name} ${course.englishName}` : course.professor;
    return (!keyword || searchable.toLocaleLowerCase("ko-KR").includes(keyword))
      && (filter.category === "전체" || course.category === filter.category)
      && (filter.area === "전체" || course.area === filter.area);
  });
}
export function paginate<T>(items: T[], requestedPage: number, size = 24) {
  const pageSize = Number.isSafeInteger(size) && size > 0 ? size : 24;
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(pageCount, Math.max(1, Number.isFinite(requestedPage) ? Math.floor(requestedPage) : 1));
  return { page, pageCount, items: items.slice((page - 1) * pageSize, page * pageSize) };
}
