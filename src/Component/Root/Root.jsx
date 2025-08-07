
import {Outlet} from "react-router-dom"
import 'react-toastify/dist/ReactToastify.css';
const Root = () => {
    return (
        <div>
           
            <Outlet></Outlet>
        </div>
    );
};

export default Root;