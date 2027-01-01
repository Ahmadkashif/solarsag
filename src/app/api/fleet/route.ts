import { fleet } from "@/product/fleet";
import { showFleet } from "@/product/show";
import { api } from "@/server/api";

export const GET = api(({ ws }) => showFleet(fleet(ws)));
