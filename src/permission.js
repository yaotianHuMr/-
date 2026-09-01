// 路由守卫
import router from "@/router";

const whiteList = ["/login", "/rivers"];

router.beforeEach((to, from, next) => {
  if (whiteList.indexOf(to.path) !== -1) {
    next();
  } else {
    let token = sessionStorage.getItem("token");
    if (!token) {
      next("/login");
    } else {
      next();
    }
  }
  // next()
});
