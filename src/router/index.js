import Vue from "vue";
import VueRouter from "vue-router";

Vue.use(VueRouter);

const routes = [
  {
    path: "/",
    name: "layout",
    component: () => import("@/views/layout"),
    children: [
      {
        path: "/Student",
        name: "Student",
        component: () => import("@/views/Student")
      }
    ]
  },
  {
    path: "/login",
    name: "login",
    component: () => import("@/views/login")
  },
  {
    path: "/rivers",
    name: "rivers",
    component: () => import("@/views/RiverGeoJSON")
  }
];

const router = new VueRouter({
  routes
});

export default router;
