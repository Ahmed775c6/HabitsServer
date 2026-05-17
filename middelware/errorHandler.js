export const notFound = (req, res, next) => {
    const error = new Error(`Not Found - ${req.originalUrl}`);
    res.status(404).json({message : `Route not found - ${req.originalUrl}`});
    // don't call next(error) after sending the response
    }
export const errorHandler = (err, req, res, next) => {
    console.error(err);
const status = res.statusCode  && res.statusCode !== 200 ? res.statusCode : 500 ;
    if (!res.headersSent) {
        res.status(status).json({ message: err.message || "Internal Server Error" });
    }
}
